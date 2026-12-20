import { Eye, EyeOff } from 'lucide-solid'
import { createSignal, Show } from 'solid-js'
import type { CosSyncConfig } from '@ipc/contract'
import SettingsField from '$lib/components/settings/SettingsField'
import SettingsRow from '$lib/components/settings/SettingsRow'
import SettingsSwitch from '$lib/components/settings/SettingsSwitch'
import { Tooltip } from '$lib/components/ui/tooltip'
import { setSyncField, type SyncTarget } from '$lib/stores/settings-draft.svelte'

const MB = 1024 * 1024
const fieldButton =
  'grid size-6 place-items-center rounded-[4px] text-muted-foreground/70 outline-none transition-colors hover:bg-foreground/[0.06] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50'

export default function SyncSettings(props: {
  target: SyncTarget
  sync: CosSyncConfig
  title?: string
}) {
  const [revealSecret, setRevealSecret] = createSignal(false)
  const title = () => props.title ?? 'COS 云同步'

  const limitMb = () =>
    props.sync.skipSizeLargerThan < 0
      ? '-1'
      : String(Math.round((props.sync.skipSizeLargerThan / MB) * 10) / 10)

  function setField<K extends keyof CosSyncConfig>(key: K, value: CosSyncConfig[K]): void {
    setSyncField(props.target, key, value)
  }

  function setLimit(raw: string): void {
    const value = Number(raw)
    setField(
      'skipSizeLargerThan',
      !Number.isFinite(value) || value < 0 ? -1 : Math.round(value * MB)
    )
  }

  function setInt(
    key: 'concurrency' | 'protectModifyPercentage',
    raw: string,
    min: number,
    max: number
  ): void {
    const value = Number(raw)
    if (!Number.isFinite(value)) return
    setField(key, Math.min(Math.max(Math.round(value), min), max))
  }

  return (
    <>
      <Show when={title()}>
        <div class="border-y border-line bg-foreground/[0.025] px-4 py-1.5">
          <span class="text-[11px] font-medium tracking-wide text-muted-foreground">
            {title()}
          </span>
        </div>
      </Show>

      <SettingsRow
        label="服务地址"
        hint="COS 访问域名，不带协议头；自建 S3 兼容服务可写成 http://host:port。"
      >
        <SettingsField
          value={props.sync.endpoint}
          oninput={(next) => setField('endpoint', next)}
          ariaLabel="COS 服务地址"
          placeholder="cos.ap-shanghai.myqcloud.com"
        />
      </SettingsRow>

      <SettingsRow label="地域" hint="参与签名的 region，必须与存储桶所在地域一致。">
        <SettingsField
          value={props.sync.region}
          oninput={(next) => setField('region', next)}
          ariaLabel="COS 地域"
          placeholder="ap-shanghai"
        />
      </SettingsRow>

      <SettingsRow label="存储桶" hint="形如 bucket-1250000000，尾部带 APPID。">
        <SettingsField
          value={props.sync.bucket}
          oninput={(next) => setField('bucket', next)}
          ariaLabel="COS 存储桶"
          placeholder="bucket-1250000000"
        />
      </SettingsRow>

      <SettingsRow label="路径前缀" hint="远端对象都放在这个前缀下，留空表示桶根目录。">
        <SettingsField
          value={props.sync.remotePrefix}
          oninput={(next) => setField('remotePrefix', next)}
          ariaLabel="COS 路径前缀"
          placeholder=""
        />
      </SettingsRow>

      <SettingsRow label="SecretId" hint="密钥只写入本机 config.yaml，该文件不进版本库。">
        <SettingsField
          value={props.sync.accessKeyId}
          oninput={(next) => setField('accessKeyId', next)}
          ariaLabel="COS SecretId"
          placeholder="AKID…"
        />
      </SettingsRow>

      <SettingsRow label="SecretKey" hint="密钥只写入本机 config.yaml，该文件不进版本库。">
        <SettingsField
          value={props.sync.secretAccessKey}
          type={revealSecret() ? 'text' : 'password'}
          oninput={(next) => setField('secretAccessKey', next)}
          ariaLabel="COS SecretKey"
          placeholder="••••••••"
          trailing={
            <Tooltip label={revealSecret() ? '隐藏密钥' : '显示密钥'} class="shrink-0">
              <button
                class={fieldButton}
                type="button"
                aria-label={revealSecret() ? '隐藏密钥' : '显示密钥'}
                onClick={() => setRevealSecret(!revealSecret())}
              >
                <Show when={revealSecret()} fallback={<Eye class="size-[13px]" strokeWidth={1.9} />}>
                  <EyeOff class="size-[13px]" strokeWidth={1.9} />
                </Show>
              </button>
            </Tooltip>
          }
        />
      </SettingsRow>

      <SettingsRow label="并发数" hint="同时上传的文件数，开太大容易被对象存储限流。">
        <SettingsField
          type="number"
          value={props.sync.concurrency}
          align="right"
          onchange={(next) => setInt('concurrency', next, 1, 64)}
          ariaLabel="并发上传数"
        />
      </SettingsRow>

      <SettingsRow label="单文件上限" hint="超过该体积的文件不参与同步，填 -1 表示不限。">
        <SettingsField
          type="number"
          value={limitMb()}
          align="right"
          suffix="MB"
          onchange={setLimit}
          ariaLabel="单文件体积上限（MB）"
        />
      </SettingsRow>

      <SettingsRow
        label="目录占位对象"
        hint="为每层目录写一个占位对象，便于在控制台直接看到目录结构。"
      >
        <SettingsSwitch
          checked={props.sync.generateFolderObject}
          label="为每层目录写占位对象"
          onchange={(next) => setField('generateFolderObject', next)}
        />
      </SettingsRow>

      <SettingsRow
        label="路径风格寻址"
        hint="桶名放进路径而非子域，自建 S3 兼容服务通常需要打开。"
      >
        <SettingsSwitch
          checked={props.sync.forcePathStyle}
          label="使用路径风格寻址"
          onchange={(next) => setField('forcePathStyle', next)}
        />
      </SettingsRow>

      <SettingsRow
        label="删除远端多余文件"
        hint="本地已删除的文件，同步时一并删掉远端对象。"
      >
        <SettingsSwitch
          checked={props.sync.deleteRemote}
          label="删除远端多余文件"
          onchange={(next) => setField('deleteRemote', next)}
        />
      </SettingsRow>

      <SettingsRow
        label="删除保护阈值"
        hint="拟删除对象占比超过该百分比时整次同步中止；低于阈值才真的删。"
        last
      >
        <SettingsField
          type="number"
          value={props.sync.protectModifyPercentage}
          align="right"
          suffix="%"
          onchange={(next) => setInt('protectModifyPercentage', next, 0, 100)}
          ariaLabel="删除保护阈值（百分比）"
        />
      </SettingsRow>
    </>
  )
}
