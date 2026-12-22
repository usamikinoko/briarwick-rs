import { createSignal } from 'solid-js'
import type { SyncErrorCode, SyncProgress, SyncResult, SyncScope } from '@ipc/contract'
import { bridge } from '$lib/bridge'
import { pushMessage, updateMessage } from '$lib/stores/message.svelte'
import { formatFileSize } from '$lib/utils/format'

const [running, setRunning] = createSignal(false)
const [progress, setProgress] = createSignal<SyncProgress | null>(null)

const SUBJECT: Record<SyncScope, string> = {
  images: '图库资源目录',
  notes: '知识仓库目录',
  journal: '日记仓库目录',
  music: '音乐目录'
}

const ERROR_TEXT: Record<SyncErrorCode, string> = {
  'no-root': '还没有配置图库资源目录',
  'missing-root': '图库资源目录不存在或无法访问',
  'not-configured': 'COS 同步尚未配置，请在设置页填写',
  auth: '密钥或存储桶不正确，检查后重试 COS 地址',
  network: '无法连接 COS，检查网络或稍后重试',
  guard: '待删除的对象超过保护阈值，已中止',
  canceled: '已终止同步',
  failed: '同步失败'
}

export const sync = {
  get running(): boolean {
    return running()
  },
  get progress(): SyncProgress | null {
    return progress()
  }
}

function describe(state: SyncProgress, scope: SyncScope): string {
  switch (state.phase) {
    case 'scanning':
      return `正在扫描本地${SUBJECT[scope]}…`
    case 'listing':
      return `正在读取远端对象${state.skipped > 0 ? `（跳过 ${state.skipped} 个大文件）` : ''}`
    case 'uploading': {
      const counts = `已传 ${state.done}/${state.total} · 跳过 ${state.skipped}${state.failed > 0 ? ` · 失败 ${state.failed}` : ''}`
      const volume = `${formatFileSize(state.bytesDone)} / ${formatFileSize(state.bytesTotal)}`
      return state.current ? `${counts}\n${volume} · ${state.current}` : `${counts}\n${volume}`
    }
    case 'deleting':
      return `正在清理远端多余对象（${state.done}/${state.total}）`
    case 'done':
      return `远端已与本${SUBJECT[scope]}对齐`
    default:
      return ''
  }
}

function errorText(code: SyncErrorCode, scope: SyncScope): string {
  if (code === 'no-root') return `还没有配置${SUBJECT[scope]}`
  if (code === 'missing-root') return `${SUBJECT[scope]}不存在或无法访问`
  return ERROR_TEXT[code] ?? '同步失败'
}

function resultText(result: SyncResult, scope: SyncScope): string {
  if (!result.ok) {
    const reason = result.code ? errorText(result.code, scope) : '同步失败'
    return result.detail ? `${reason}\n${result.detail}` : reason
  }
  const parts = [`${result.uploaded} 个已上传`, `${result.skipped} 个未变`]
  if (result.deleted > 0) parts.push(`${result.deleted} 个远端对象已删除`)
  if (result.failed > 0) parts.push(`${result.failed} 个失败`)
  parts.push(formatFileSize(result.bytes))
  return parts.join(' · ')
}

let canceling = false

export async function startSync(scope: SyncScope = 'images'): Promise<void> {
  if (running()) return
  canceling = false
  setRunning(true)
  setProgress(null)
  const id = pushMessage({
    title: scope === 'images' ? '同步到 COS' : `同步${SUBJECT[scope]}到 COS`,
    description: '正在准备…',
    tone: 'info',
    duration: 0,
    timing: true
  })

  // 同步进度事件可能非常密集；按固定节拍合并，避免提示文案和进度条抖动。
  let latest: SyncProgress | null = null
  let flushTimer: ReturnType<typeof setTimeout> | null = null
  let stopped = false

  function cancelPending(): void {
    if (flushTimer !== null) {
      clearTimeout(flushTimer)
      flushTimer = null
    }
    latest = null
  }

  function flushProgress(): void {
    flushTimer = null
    const next = latest
    latest = null
    if (!next || stopped) return
    setProgress(next)
    updateMessage(id, {
      description: describe(next, scope),
      progress:
        next.phase === 'uploading' || next.phase === 'deleting'
          ? next.total > 0
            ? Math.min(next.done / next.total, 1)
            : null
          : null
    })
  }

  let release = (): void => undefined
  function stopProgress(): void {
    if (stopped) return
    stopped = true
    release()
    cancelPending()
  }

  release = bridge.sync.onProgress((next) => {
    latest = next
    if (flushTimer === null) {
      flushTimer = setTimeout(flushProgress, 120)
    }
  })
  try {
    const result = await bridge.sync.start(scope)
    stopProgress()
    const ok = result.ok
    updateMessage(id, {
      title: ok ? '同步完成' : result.code === 'canceled' ? '同步已终止' : '同步未完成',
      description: resultText(result, scope),
      tone: ok ? 'success' : result.code === 'canceled' ? 'info' : 'error',
      progress: null,
      timing: false,
      duration: 4000
    })
  } catch (error) {
    stopProgress()
    updateMessage(id, {
      title: '同步未完成',
      description: error instanceof Error ? error.message : '同步失败',
      tone: 'error',
      progress: null,
      timing: false,
      duration: 4000
    })
  } finally {
    stopProgress()
    canceling = false
    setRunning(false)
  }
}

export function cancelSync(scope: SyncScope = 'images'): void {
  if (!running() || canceling) return
  canceling = true
  bridge.sync.cancel(scope)
}
