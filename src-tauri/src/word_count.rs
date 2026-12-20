#[derive(Debug, Clone, Copy, Default, serde::Serialize, serde::Deserialize)]
pub struct TextCount {
    pub words: usize,
    pub chars: usize,
}

fn strip_front_matter(text: &str) -> &str {
    if !text.starts_with("---") {
        return text;
    }
    let rest = if let Some(value) = text.strip_prefix("---\r\n") {
        value
    } else if let Some(value) = text.strip_prefix("---\n") {
        value
    } else {
        return text;
    };

    let bytes = rest.as_bytes();
    let mut line_start = 0usize;
    while line_start < bytes.len() {
        let mut line_end = line_start;
        while line_end < bytes.len() && bytes[line_end] != b'\n' {
            line_end += 1;
        }
        let line = rest[line_start..line_end].trim_end_matches('\r');
        if line == "---" {
            let consumed = "---".len()
                + if text.starts_with("---\r\n") { 2 } else { 1 }
                + line_start
                + (line_end - line_start)
                + if line_end < bytes.len() { 1 } else { 0 };
            return &text[consumed.min(text.len())..];
        }
        line_start = line_end + 1;
    }
    text
}

fn is_cjk(ch: char) -> bool {
    matches!(ch as u32, 0x3400..=0x4dbf | 0x4e00..=0x9fff | 0xf900..=0xfaff)
}

fn is_word_start(ch: char) -> bool {
    ch.is_ascii_alphanumeric()
}

fn is_word_continue(ch: char) -> bool {
    ch.is_ascii_alphanumeric() || ch == '\'' || ch == '’' || ch == '-'
}

pub fn count_text(text: &str) -> TextCount {
    let body = strip_front_matter(text);
    let mut words = 0usize;
    let mut chars = 0usize;
    let mut in_word = false;

    for ch in body.chars() {
        if !ch.is_whitespace() {
            chars += 1;
        }
        if is_cjk(ch) {
            words += 1;
            in_word = false;
        } else if in_word {
            if !is_word_continue(ch) {
                in_word = false;
            }
        } else if is_word_start(ch) {
            words += 1;
            in_word = true;
        }
    }

    TextCount { words, chars }
}

pub fn count_words(text: &str) -> usize {
    count_text(text).words
}
