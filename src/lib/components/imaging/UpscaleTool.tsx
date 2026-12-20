import { Copy, Download, Sparkles, Trash } from 'lucide-solid'
import { Button } from '$lib/components/ui/button'
import { formatFileSize } from '$lib/utils/format'
import UpscalePanel from './UpscalePanel'
import { upscaleSession } from './upscale-session.svelte'
import UpscaleStage from './UpscaleStage'

export default function UpscaleTool() {
  const session = upscaleSession
  void session.boot()

  const empty = () => session.image === null

  const info = () => {
    const image = session.image
    if (!image) return '工作区是空的'

    const source = `${image.width}×${image.height} · ${formatFileSize(image.bytes)}`
    const result = session.result
    if (!result) return `${source} · 待提升`
    return `${source} → ${result.width}×${result.height} · ${formatFileSize(result.blob.size)}`
  }

  return (
    <div class="flex min-h-0 flex-1">
      <aside class="flex w-[232px] shrink-0 flex-col border-r border-line" aria-label="提升参数">
        <div class="min-h-0 flex-1 overflow-y-auto">
          <UpscalePanel session={session} />
        </div>
      </aside>

      <div class="flex min-h-0 min-w-0 flex-1 flex-col">
        <UpscaleStage session={session} />

        <footer class="flex h-11 shrink-0 items-center justify-between gap-3 border-t border-line px-3">
          <span class="truncate text-[11.5px] tabular-nums text-muted-foreground">{info()}</span>

          <div class="flex shrink-0 items-center gap-2">
            <Button variant="outline" size="md" disabled={empty()} onClick={() => session.clear()}>
              <Trash class="size-3.5" strokeWidth={1.9} />
              清空
            </Button>
            <Button
              variant="outline"
              size="md"
              disabled={empty() || session.busy}
              onClick={() => void session.upscale()}
            >
              <Sparkles class="size-3.5" strokeWidth={1.9} />
              提升
            </Button>
            <Button
              variant="outline"
              size="md"
              disabled={!session.result || session.busy}
              onClick={() => void session.copy()}
            >
              <Copy class="size-3.5" strokeWidth={1.9} />
              复制
            </Button>
            <Button
              variant="solid"
              size="md"
              disabled={!session.result || session.busy}
              onClick={() => void session.save()}
            >
              <Download class="size-3.5" strokeWidth={2} />
              下载
            </Button>
          </div>
        </footer>
      </div>
    </div>
  )
}
