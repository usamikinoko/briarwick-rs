import { createSignal } from 'solid-js'
import type { NoteScope } from '@ipc/contract'
import { bridge } from '$lib/bridge'
import { Button } from '$lib/components/ui/button'
import { askConfirm } from '$lib/stores/dialog.svelte'
import { pushMessage } from '$lib/stores/message.svelte'

export default function AttachmentCleanup(props: { scope: NoteScope }) {
  const [busy, setBusy] = createSignal(false)
  const api = () => (props.scope === 'journal' ? bridge.journal : bridge.notes)

  async function run(): Promise<void> {
    if (busy()) return
    setBusy(true)

    try {
      const counted = await api().pruneAttachments(true)
      if (!counted.ok) {
        pushMessage({
          title: '检查失败',
          description: counted.detail ?? '无法读取附件目录',
          tone: 'error'
        })
        return
      }

      if (counted.count === 0) {
        pushMessage({
          title: '没有需要清理的图像',
          description: '正文引用与附件目录已经对齐',
          tone: 'info'
        })
        return
      }

      const confirmed = await askConfirm({
        title: '清理未引用的图像',
        message: `本次总共会删除 ${counted.count} 张图像，它们会被移入系统回收站。`,
        confirmText: '清理',
        danger: true
      })
      if (!confirmed) return

      const done = await api().pruneAttachments(false)
      if (!done.ok) {
        pushMessage({
          title: '清理失败',
          description: done.detail ?? '请稍后重试',
          tone: 'error'
        })
        return
      }

      pushMessage({ title: `已清理 ${done.count} 张图像`, tone: 'success' })
    } catch {
      pushMessage({ title: '清理失败', description: '请稍后重试', tone: 'error' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Button variant="outline" size="md" disabled={busy()} onClick={() => void run()}>
      {busy() ? '正在检查…' : '检查并清理'}
    </Button>
  )
}
