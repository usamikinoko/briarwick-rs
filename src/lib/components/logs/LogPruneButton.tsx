import { Trash2 } from 'lucide-solid'
import { createSignal } from 'solid-js'
import { LOG_KEEP_DAYS } from '@ipc/contract'
import { bridge } from '$lib/bridge'
import { Button } from '$lib/components/ui/button'
import { askConfirm } from '$lib/stores/dialog.svelte'
import { pushMessage } from '$lib/stores/message.svelte'

export default function LogPruneButton() {
  const [busy, setBusy] = createSignal(false)

  async function prune(): Promise<void> {
    if (busy()) return
    setBusy(true)
    try {
      const confirmed = await askConfirm({
        title: '清理旧日志',
        message: `将删除 ${LOG_KEEP_DAYS} 天之前的日志文件，今天的日志不受影响。`,
        confirmText: '删除',
        danger: true
      })
      if (!confirmed) return

      const result = await bridge.logs.prune()
      pushMessage({
        title: '旧日志已清理',
        description: result.removed > 0 ? `删除 ${result.removed} 个，保留 ${result.kept} 个` : '没有需要删除的日志',
        tone: 'success'
      })
    } catch (error) {
      pushMessage({ title: '日志清理失败', description: String(error), tone: 'error' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      tooltip={busy() ? '正在清理…' : `清理 ${LOG_KEEP_DAYS} 天前的日志`}
      disabled={busy()}
      onClick={() => void prune()}
    >
      <Trash2 class="size-[18px]" strokeWidth={1.9} />
    </Button>
  )
}
