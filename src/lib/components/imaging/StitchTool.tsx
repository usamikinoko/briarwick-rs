import { Copy, Download, Trash } from 'lucide-solid'
import { Button } from '$lib/components/ui/button'
import StitchPanel from './StitchPanel'
import { stitchSession } from './stitch-session.svelte'
import StitchStage from './StitchStage'

export default function StitchTool() {
  const session = stitchSession
  void session.boot()

  const empty = () => session.images.length === 0

  const info = () => {
    const plan = session.plan
    if (!plan || empty()) return '工作区是空的'
    return `${plan.used} 张 · 输出 ${plan.width}×${plan.height}`
  }

  return (
    <div class="flex min-h-0 flex-1">
      <aside class="flex w-[280px] shrink-0 flex-col border-r border-line" aria-label="拼接参数">
        <div class="min-h-0 flex-1 overflow-y-auto">
          <StitchPanel session={session} />
        </div>
      </aside>

      <div class="flex min-h-0 min-w-0 flex-1 flex-col">
        <StitchStage session={session} />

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
              onClick={() => void session.copy()}
            >
              <Copy class="size-[18px]" strokeWidth={1.9} />
              复制
            </Button>
            <Button
              variant="solid"
              size="sm"
              disabled={empty() || session.busy}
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
