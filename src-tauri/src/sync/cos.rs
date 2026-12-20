use std::collections::BTreeMap;
use std::time::Duration;

use chrono::Utc;
use hmac::{Hmac, Mac};
use percent_encoding::{utf8_percent_encode, AsciiSet, NON_ALPHANUMERIC};
use regex::Regex;
use sha2::{Digest, Sha256};
use std::sync::OnceLock;

use crate::config::CosSyncConfig;

const ALGORITHM: &str = "AWS4-HMAC-SHA256";
const SERVICE: &str = "s3";
const LIST_PAGE_SIZE: &str = "1000";

const ENCODE_SET: &AsciiSet = &NON_ALPHANUMERIC
    .remove(b'-')
    .remove(b'_')
    .remove(b'.')
    .remove(b'~');

#[derive(Debug, Clone)]
pub struct CosError {
    pub code: String,
    pub message: String,
}

impl std::fmt::Display for CosError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{}", self.message)
    }
}

impl std::error::Error for CosError {}

impl CosError {
    fn new(code: &str, message: String) -> Self {
        Self { code: code.into(), message }
    }
}

#[derive(Debug, Clone)]
pub struct RemoteObject {
    pub key: String,
    pub size: u64,
    pub last_modified: i64,
}

fn sha256_hex(data: &[u8]) -> String {
    let mut hasher = Sha256::new();
    hasher.update(data);
    hex::encode(hasher.finalize())
}

fn hmac_sha256(key: &[u8], data: &str) -> Vec<u8> {
    let mut mac = Hmac::<Sha256>::new_from_slice(key).expect("hmac key");
    mac.update(data.as_bytes());
    mac.finalize().into_bytes().to_vec()
}

fn encode_rfc3986(value: &str) -> String {
    utf8_percent_encode(value, ENCODE_SET).to_string()
}

fn encode_key_path(key: &str) -> String {
    key.split('/').map(encode_rfc3986).collect::<Vec<_>>().join("/")
}

fn canonical_query_string(query: &BTreeMap<String, String>) -> String {
    let mut pairs: Vec<(String, String)> =
        query.iter().map(|(key, value)| (encode_rfc3986(key), encode_rfc3986(value))).collect();
    pairs.sort_by(|left, right| left.0.cmp(&right.0).then_with(|| left.1.cmp(&right.1)));
    pairs.into_iter().map(|(key, value)| format!("{key}={value}")).collect::<Vec<_>>().join("&")
}

#[derive(Clone)]
pub struct CosClient {
    config: CosSyncConfig,
    scheme: String,
    host: String,
    base_path: String,
    client: reqwest::Client,
}

impl CosClient {
    pub fn new(config: CosSyncConfig) -> Self {
        let raw = config.endpoint.trim().trim_end_matches('/').to_string();
        let lower = raw.to_lowercase();
        let (scheme, endpoint) = if let Some(rest) = lower.strip_prefix("https://") {
            ("https", raw[raw.len() - rest.len()..].to_string())
        } else if let Some(rest) = lower.strip_prefix("http://") {
            ("http", raw[raw.len() - rest.len()..].to_string())
        } else {
            ("https", raw.clone())
        };
        let host = if config.force_path_style {
            endpoint
        } else {
            format!("{}.{}", config.bucket, endpoint)
        };
        let base_path = if config.force_path_style { format!("/{}", config.bucket) } else { String::new() };
        Self { config, scheme: scheme.into(), host, base_path, client: reqwest::Client::new() }
    }

    fn sign(
        &self,
        method: &str,
        path: &str,
        canonical_query: &str,
        extra: &BTreeMap<String, String>,
        payload_hash: &str,
        now: &chrono::DateTime<Utc>,
    ) -> BTreeMap<String, String> {
        let stamp = now.format("%Y%m%dT%H%M%SZ").to_string();
        let date = now.format("%Y%m%d").to_string();
        let mut headers: BTreeMap<String, String> = BTreeMap::new();
        headers.insert("host".into(), self.host.clone());
        headers.insert("x-amz-content-sha256".into(), payload_hash.to_string());
        headers.insert("x-amz-date".into(), stamp.clone());
        for (key, value) in extra {
            headers.insert(key.to_lowercase(), value.trim().to_string());
        }
        let canonical_headers: String = headers
            .iter()
            .map(|(name, value)| format!("{name}:{}\n", value.trim()))
            .collect();
        let signed_headers = headers.keys().cloned().collect::<Vec<_>>().join(";");
        let canonical_request = [method, path, canonical_query, &canonical_headers, &signed_headers, payload_hash].join("\n");
        let scope = format!("{date}/{}/{SERVICE}/aws4_request", self.config.region);
        let string_to_sign = [ALGORITHM, &stamp, &scope, &sha256_hex(canonical_request.as_bytes())].join("\n");
        let k_date = hmac_sha256(format!("AWS4{}", self.config.secret_access_key).as_bytes(), &date);
        let k_region = hmac_sha256(&k_date, &self.config.region);
        let k_service = hmac_sha256(&k_region, SERVICE);
        let k_signing = hmac_sha256(&k_service, "aws4_request");
        let signature = hex::encode(hmac_sha256(&k_signing, &string_to_sign));
        headers.insert(
            "authorization".into(),
            format!(
                "{ALGORITHM} Credential={}/{scope}, SignedHeaders={signed_headers}, Signature={signature}",
                self.config.access_key_id
            ),
        );
        headers
    }

    async fn send(
        &self,
        method: &str,
        key: &str,
        query: &BTreeMap<String, String>,
        body: Option<Vec<u8>>,
        extra: &BTreeMap<String, String>,
    ) -> Result<String, CosError> {
        let path = format!("{}/{}", self.base_path, encode_key_path(key));
        let canonical_query = canonical_query_string(query);
        let payload_hash = sha256_hex(body.as_deref().unwrap_or(&[]));
        let now = Utc::now();
        let headers = self.sign(method, &path, &canonical_query, extra, &payload_hash, &now);
        let url = format!(
            "{}://{}{}{}",
            self.scheme,
            self.host,
            path,
            if canonical_query.is_empty() { String::new() } else { format!("?{canonical_query}") }
        );
        let timeout = if body.is_some() { Duration::from_secs(120) } else { Duration::from_secs(30) };
        let mut request = self.client.request(reqwest::Method::from_bytes(method.as_bytes()).unwrap_or(reqwest::Method::GET), &url).timeout(timeout);
        for (name, value) in &headers {
            if name == "host" {
                continue;
            }
            request = request.header(name, value);
        }
        if let Some(data) = body {
            request = request.body(data);
        }
        let response = request.send().await.map_err(|error| CosError::new("network", format!("连接 COS 失败：{error}")))?;
        let status = response.status();
        let text = response.text().await.unwrap_or_default();
        if status.is_success() {
            return Ok(text);
        }
        let code = if status.as_u16() == 401 || status.as_u16() == 403 {
            "auth"
        } else if status.as_u16() >= 500 {
            "network"
        } else {
            "failed"
        };
        let snippet: String = text.chars().take(240).collect();
        Err(CosError::new(code, format!("COS 返回 {status}：{}", if snippet.is_empty() { status.to_string() } else { snippet })))
    }

    pub async fn list(&self, prefix: &str) -> Result<Vec<RemoteObject>, CosError> {
        let mut objects = Vec::new();
        let mut token = String::new();
        loop {
            let mut query = BTreeMap::new();
            query.insert("list-type".into(), "2".into());
            query.insert("max-keys".into(), LIST_PAGE_SIZE.into());
            query.insert("prefix".into(), prefix.to_string());
            if !token.is_empty() {
                query.insert("continuation-token".into(), token.clone());
            }
            let xml = self.send("GET", "", &query, None, &BTreeMap::new()).await?;
            objects.extend(parse_contents(&xml));
            let truncated = tag_text(&xml, "IsTruncated").eq_ignore_ascii_case("true");
            let next = tag_text(&xml, "NextContinuationToken");
            if !truncated || next.is_empty() {
                break;
            }
            token = next;
        }
        Ok(objects)
    }

    pub async fn put(&self, key: &str, body: Vec<u8>, content_type: &str) -> Result<(), CosError> {
        let mut extra = BTreeMap::new();
        extra.insert("content-type".into(), content_type.to_string());
        self.send("PUT", key, &BTreeMap::new(), Some(body), &extra).await.map(|_| ())
    }

    pub async fn put_folder(&self, key: &str) -> Result<(), CosError> {
        let mut extra = BTreeMap::new();
        extra.insert("content-type".into(), "application/x-directory".into());
        let folder_key = if key.ends_with('/') { key.to_string() } else { format!("{key}/") };
        self.send("PUT", &folder_key, &BTreeMap::new(), Some(Vec::new()), &extra).await.map(|_| ())
    }

    pub async fn remove(&self, key: &str) -> Result<(), CosError> {
        self.send("DELETE", key, &BTreeMap::new(), None, &BTreeMap::new()).await.map(|_| ())
    }
}

fn tag_text(xml: &str, tag: &str) -> String {
    static CACHE: OnceLock<std::sync::Mutex<BTreeMap<String, Regex>>> = OnceLock::new();
    let cache = CACHE.get_or_init(|| std::sync::Mutex::new(BTreeMap::new()));
    let pattern = {
        let mut guard = cache.lock().unwrap_or_else(|e| e.into_inner());
        guard
            .entry(tag.to_string())
            .or_insert_with(|| Regex::new(&format!(r"<{tag}>([\s\S]*?)</{tag}>")).expect("tag regex"))
            .clone()
    };
    pattern.captures(xml).and_then(|c| c.get(1)).map(|m| decode_xml(m.as_str())).unwrap_or_default()
}

fn decode_xml(value: &str) -> String {
    static RE: OnceLock<Regex> = OnceLock::new();
    let re = RE.get_or_init(|| Regex::new(r"&#(\d+);").expect("numeric entity"));
    let numeric = re.replace_all(value, |caps: &regex::Captures| {
        caps.get(1)
            .and_then(|m| m.as_str().parse::<u32>().ok())
            .and_then(char::from_u32)
            .map(|ch| ch.to_string())
            .unwrap_or_default()
    });
    numeric
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&apos;", "'")
        .replace("&amp;", "&")
}

fn parse_contents(xml: &str) -> Vec<RemoteObject> {
    static RE: OnceLock<Regex> = OnceLock::new();
    let re = RE.get_or_init(|| Regex::new(r"<Contents>([\s\S]*?)</Contents>").expect("contents regex"));
    let mut objects = Vec::new();
    for captures in re.captures_iter(xml) {
        let block = captures.get(1).map(|m| m.as_str()).unwrap_or("");
        let key = tag_text(block, "Key");
        if key.is_empty() {
            continue;
        }
        let size = tag_text(block, "Size").parse::<u64>().unwrap_or(0);
        let modified_text = tag_text(block, "LastModified");
        let last_modified = chrono::DateTime::parse_from_rfc3339(&modified_text)
            .map(|date| date.timestamp_millis())
            .unwrap_or(0);
        objects.push(RemoteObject { key, size, last_modified });
    }
    objects
}
