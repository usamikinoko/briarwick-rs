import { Copy, FolderOpen, RotateCcw } from 'lucide-solid'
import { createEffect, createMemo, createSignal, onCleanup, Show } from 'solid-js'
import { Button } from '$lib/components/ui/button'
import { bridge } from '$lib/bridge'
import { copyImage } from '$lib/stores/library.svelte'
import { imageViewer } from '$lib/stores/image-viewer.svelte'
import { formatFileSize } from '$lib/utils/format'
import { mediaUrl } from '$lib/utils/media'

const SCALE_MIN = 0.25
const SCALE_MAX = 4
const SCALE_STEP = 0.25

export default function ImageViewer() {
  const image = () => imageViewer.image
  const source = createMemo(() => {
    const current = image()
    return current ? mediaUrl(current.path, 0, current.modifiedAt) : ''
  })
  const [loaded, setLoaded] = createSignal(false)

  const [scale, setScale] = createSignal(1)
  const [offset, setOffset] = createSignal({ x: 0, y: 0 })
  const [drag, setDrag] = createSignal<{
    startX: number
    startY: number
    baseX: number
    baseY: number
  } | null>(null)

  let imageEl: HTMLImageElement | undefined
  let rafId = 0
  let wheelFrame = 0
  let wheelDelta = 0
  let pending = { x: 0, y: 0 }

  createEffect(() => {
    const current = image()
    const key = current ? `${current.path}|${current.modifiedAt}` : ''
    void key
    setScale(1)
    setOffset({ x: 0, y: 0 })
    setLoaded(false)
  })

  onCleanup(() => {
    if (rafId) cancelAnimationFrame(rafId)
    if (wheelFrame) cancelAnimationFrame(wheelFrame)
  })

  function reset(): void {
    setScale(1)
    setOffset({ x: 0, y: 0 })
  }

  const transformText = createMemo(
    () =>
      `translate3d(-50%, -50%, 0) translate3d(${offset().x}px, ${offset().y}px, 0) scale(${scale()})`
  )

  function onWheel(event: WheelEvent): void {
    event.preventDefault()
    wheelDelta += event.deltaY
    if (wheelFrame) return
    wheelFrame = requestAnimationFrame(() => {
      wheelFrame = 0
      const delta = wheelDelta
      wheelDelta = 0
      if (!delta) return
      const direction = delta < 0 ? 1 : -1
      setScale(Math.min(Math.max(scale() + direction * SCALE_STEP, SCALE_MIN), SCALE_MAX))
    })
  }

  function onPointerDown(event: PointerEvent): void {
    const current = offset()
    setDrag({
      startX: event.clientX,
      startY: event.clientY,
      baseX: current.x,
      baseY: current.y
    })
    pending = { x: current.x, y: current.y }
    if (imageEl) imageEl.style.transition = 'none'
    const target = event.currentTarget as Element
    target.setPointerCapture(event.pointerId)
  }

  function onPointerMove(event: PointerEvent): void {
    const current = drag()
    if (!current || !imageEl) return
    pending = {
      x: current.baseX + (event.clientX - current.startX),
      y: current.baseY + (event.clientY - current.startY)
    }
    if (rafId) return
    rafId = requestAnimationFrame(() => {
      rafId = 0
      if (!drag() || !imageEl) return
      imageEl.style.transform = `translate3d(-50%, -50%, 0) translate3d(${pending.x}px, ${pending.y}px, 0) scale(${scale()})`
    })
  }

  function onPointerUp(event: PointerEvent): void {
    if (!drag() || !imageEl) {
      setDrag(null)
      return
    }
    setOffset(pending)
    setDrag(null)
    imageEl.style.transition = 'transform 75ms ease-out'
    if (rafId) {
      cancelAnimationFrame(rafId)
      rafId = 0
    }
    const target = event.currentTarget as Element
    if (target.hasPointerCapture(event.pointerId)) {
      target.releasePointerCapture(event.pointerId)
    }
  }

  const scalePercent = createMemo(() => Math.round(scale() * 100))
  const canGoSmaller = () => scale() > SCALE_MIN
  const canGoLarger = () => scale() < SCALE_MAX

  function nudge(delta: number): void {
    setScale(Math.min(Math.max(scale() + delta, SCALE_MIN), SCALE_MAX))
  }

  let revealing = false

  async function revealInFolder(): Promise<void> {
    const current = image()
    if (!current || revealing) return
    revealing = true
    try {
      await bridge.library.showInFolder(current.path)
    } finally {
      revealing = false
    }
  }

  async function copy(): Promise<void> {
    const current = image()
    if (!current) return
    await copyImage(current.path)
  }

  return (
    <Show when={image()}>
      {(current) => (
        <div
          class="fixed inset-0 z-viewer flex items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-label={`查看 ${current().name}`}
          tabindex="-1"
          onKeyDown={(event) => {
            if (event.key === 'Escape') imageViewer.close()
          }}
        >
          <div class="absolute inset-0 bg-black/55" aria-hidden="true" onClick={() => imageViewer.close()} />

          <div class="relative z-10 flex h-[82vh] w-[min(860px,88vw)] flex-col overflow-hidden rounded-[4px] border border-white/10 bg-surface shadow-2xl shadow-black/40">
            <div
              class="relative min-h-0 flex-1 overflow-hidden bg-stage"
              role="img"
              aria-label={`${current().name} 预览`}
              onWheel={onWheel}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerLeave={onPointerUp}
            >
              <img
                ref={imageEl}
                src={source()}
                alt={current().name}
                draggable="false"
                decoding="async"
                class={`absolute left-1/2 top-1/2 max-h-[calc(100%-24px)] max-w-[calc(100%-24px)] select-none object-contain will-change-transform transition-opacity duration-200 ease-out ${loaded() ? 'opacity-100' : 'opacity-0'}`}
                style={{ transform: transformText(), transition: 'transform 75ms ease-out, opacity 200ms ease-out' }}
                onLoad={() => setLoaded(true)}
                onError={() => setLoaded(true)}
              />
            </div>

            <div class="flex shrink-0 flex-col gap-2 border-t border-line bg-surface px-4 py-2">
              <div class="flex items-center gap-3">
                <p class="min-w-0 flex-1 truncate text-[14px] font-medium text-foreground">{current().name}</p>
                <span class="shrink-0 font-mono text-[14px] tabular-nums text-muted-foreground">
                  {formatFileSize(current().size)}
                </span>
              </div>

              <div class="flex items-center gap-2">
                <Button variant="outline" size="icon" tooltip="打开图片位置" onClick={() => void revealInFolder()}>
                  <FolderOpen class="size-[18px]" strokeWidth={1.9} />
                </Button>
                <Button variant="outline" size="icon" tooltip="复制图像" onClick={() => void copy()}>
                  <Copy class="size-[18px]" strokeWidth={1.9} />
                </Button>
                <Button variant="outline" size="icon" tooltip="图像复位" onClick={reset}>
                  <RotateCcw class="size-[18px]" strokeWidth={1.9} />
                </Button>

                <div class="ml-auto flex items-center gap-2">
                  <button
                    class="grid size-7 shrink-0 place-items-center rounded-[4px] text-muted-foreground transition-[background-color,color,transform] duration-150 ease-out hover:bg-accent/60 hover:text-foreground active:scale-[0.96] disabled:opacity-40"
                    aria-label="缩小"
                    disabled={!canGoSmaller()}
                    onClick={() => nudge(-SCALE_STEP)}
                  >
                    −
                  </button>
                  <input
                    type="range"
                    min={SCALE_MIN * 100}
                    max={SCALE_MAX * 100}
                    step={SCALE_STEP * 100}
                    value={scalePercent()}
                    class="w-32"
                    aria-label="图像缩放"
                    onInput={(event) => {
                      setScale(Number(event.currentTarget.value) / 100)
                    }}
                  />
                  <button
                    class="grid size-7 shrink-0 place-items-center rounded-[4px] text-muted-foreground transition-[background-color,color,transform] duration-150 ease-out hover:bg-accent/60 hover:text-foreground active:scale-[0.96] disabled:opacity-40"
                    aria-label="放大"
                    disabled={!canGoLarger()}
                    onClick={() => nudge(SCALE_STEP)}
                  >
                    +
                  </button>
                  <span class="w-10 shrink-0 text-right font-mono text-[14px] tabular-nums text-muted-foreground">
                    {scalePercent()}%
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </Show>
  )
}
