import { ImagePlus } from 'lucide-solid'
import { createEffect, createSignal, onCleanup, onMount, Show } from 'solid-js'
import type { ConvertSession } from './convert-session.svelte'
import ProgressBar from './ProgressBar'

const PAD = 24

export default function ConvertStage(props: { session: ConvertSession }) {
  let host: HTMLDivElement | undefined
  let canvas: HTMLCanvasElement | undefined
  const [width, setWidth] = createSignal(0)
  const [height, setHeight] = createSignal(0)

  const picture = () => props.session.result?.element ?? props.session.image?.element ?? null

  function paint(): void {
    const target = canvas
    if (!target) return

    const ctx = target.getContext('2d')
    if (!ctx) return

    const w = width()
    const h = height()
    const dpr = window.devicePixelRatio || 1
    const pixelWidth = Math.max(1, Math.round(w * dpr))
    const pixelHeight = Math.max(1, Math.round(h * dpr))
    if (target.width !== pixelWidth || target.height !== pixelHeight) {
      target.width = pixelWidth
      target.height = pixelHeight
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)

    const image = picture()
    if (!image || w < 2 || h < 2) return

    const scale = Math.min(1, (w - PAD * 2) / image.naturalWidth, (h - PAD * 2) / image.naturalHeight)
    const drawWidth = image.naturalWidth * scale
    const drawHeight = image.naturalHeight * scale
    const ox = (w - drawWidth) / 2
    const oy = (h - drawHeight) / 2

    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(image, ox, oy, drawWidth, drawHeight)

    ctx.strokeStyle = 'rgba(120,124,136,.32)'
    ctx.lineWidth = 1
    ctx.strokeRect(ox - 0.5, oy - 0.5, drawWidth + 1, drawHeight + 1)
  }

  createEffect(() => {
    width()
    height()
    picture()
    paint()
  })

  onMount(() => {
    if (!host) return
    const observer = new ResizeObserver(([entry]) => {
      const box = entry.contentRect
      setWidth(box.width)
      setHeight(box.height)
    })
    observer.observe(host)
    onCleanup(() => observer.disconnect())
  })

  return (
    <div ref={host} class="relative min-h-0 flex-1 overflow-hidden bg-stage">
      <canvas ref={canvas} class="absolute inset-0 size-full" />

      <Show when={!picture()}>
        <div class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2">
          <ImagePlus class="size-8 text-muted-foreground/25" strokeWidth={1.4} />
          <p class="text-[13px] leading-5 text-muted-foreground/70">还没有图像</p>
        </div>
      </Show>

      <Show when={props.session.busy}>
        <div class="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div class="rounded-[4px] border border-line bg-surface/95 px-4 py-3 shadow-soft">
            <ProgressBar value={props.session.progress} label="正在转换格式" />
          </div>
        </div>
      </Show>
    </div>
  )
}
