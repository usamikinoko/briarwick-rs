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
      <aside class="flex w-[232px] shrink-0 flex-col border-r border-line" aria-label="拼接参数">
        <div class="min-h-0 flex-1 overflow-y-auto">
          <StitchPanel session={session} />
        </div>
      </aside>

      <div class="flex min-h-0 min-w-0 flex-1 flex-col">
        <StitchStage session={session} />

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
              onClick={() => void session.copy()}
            >
              <Copy class="size-3.5" strokeWidth={1.9} />
              复制
            </Button>
            <Button
              variant="solid"
              size="md"
              disabled={empty() || session.busy}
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
