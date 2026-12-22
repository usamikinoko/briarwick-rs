import { Copy, Crop, Download, Trash } from 'lucide-solid'
import { Button } from '$lib/components/ui/button'
import { formatFileSize } from '$lib/utils/format'
import CropPanel from './CropPanel'
import { cropSession } from './crop-session.svelte'
import CropStage from './CropStage'

export default function CropTool() {
  const session = cropSession
  void session.boot()

  const image = () => session.image
  const rect = () => session.rect

  const info = () => {
    const current = image()
    if (!current) return '工作区是空的'
    const source = `${current.width}×${current.height} · ${formatFileSize(current.bytes)}`
    const selection = rect()
    if (!selection) return source
    return `选区 ${Math.round(selection.w)}×${Math.round(selection.h)} · ${source}`
  }

  return (
    <div class="flex min-h-0 flex-1">
      <aside class="flex w-[280px] shrink-0 flex-col border-r border-line" aria-label="裁剪参数">
        <div class="min-h-0 flex-1 overflow-y-auto">
          <CropPanel session={session} />
        </div>
      </aside>

      <div class="flex min-h-0 min-w-0 flex-1 flex-col">
        <CropStage session={session} />

        <footer class="flex h-11 shrink-0 items-center justify-between gap-4 border-t border-line px-4">
          <span class="truncate text-[13px] leading-5 tabular-nums text-muted-foreground">{info()}</span>

          <div class="flex shrink-0 items-center gap-2.5">
            <Button variant="outline" size="sm" disabled={!image()} onClick={() => session.clear()}>
              <Trash class="size-[18px]" strokeWidth={1.9} />
              清空
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={!image() || session.busy}
              onClick={() => session.crop()}
            >
              <Crop class="size-[18px]" strokeWidth={1.9} />
              裁剪
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={!image() || session.busy}
              onClick={() => void session.copy()}
            >
              <Copy class="size-[18px]" strokeWidth={1.9} />
              复制
            </Button>
            <Button
              variant="solid"
              size="sm"
              disabled={!image() || session.busy}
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
