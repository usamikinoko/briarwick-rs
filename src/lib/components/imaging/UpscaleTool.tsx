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
      <aside class="flex w-[280px] shrink-0 flex-col border-r border-line" aria-label="提升参数">
        <div class="min-h-0 flex-1 overflow-y-auto">
          <UpscalePanel session={session} />
        </div>
      </aside>

      <div class="flex min-h-0 min-w-0 flex-1 flex-col">
        <UpscaleStage session={session} />

        <footer class="flex h-11 shrink-0 items-center justify-between gap-4 border-t border-line px-4">
          <span class="truncate text-[13px] leading-5 tabular-nums text-muted-foreground">{info()}</span>

          <div class="flex shrink-0 items-center gap-2.5">
            <Button variant="outline" size="sm" disabled={empty()} onClick={() => session.clear()}>
              <Trash class="size-[18px]" strokeWidth={1.9} />
              清空
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={empty() || session.busy}
              onClick={() => void session.upscale()}
            >
              <Sparkles class="size-[18px]" strokeWidth={1.9} />
              提升
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={!session.result || session.busy}
              onClick={() => void session.copy()}
            >
              <Copy class="size-[18px]" strokeWidth={1.9} />
              复制
            </Button>
            <Button
              variant="solid"
              size="sm"
              disabled={!session.result || session.busy}
              onClick={() => void session.save()}
            >
              <Download class="size-[18px]" strokeWidth={2} />
              下载
            </Button>
          </div>
        </footer>
      </div>
    </div>
  )
}
