import { ImagePlus } from 'lucide-solid'
import { createEffect, createSignal, onCleanup, onMount, Show } from 'solid-js'
import { drawStitch } from './stitch-canvas'
import type { StitchSession } from './stitch-session.svelte'

const PAD = 24

export default function StitchStage(props: { session: StitchSession }) {
  let host: HTMLDivElement | undefined
  let canvas: HTMLCanvasElement | undefined
  const [width, setWidth] = createSignal(0)
  const [height, setHeight] = createSignal(0)

  const plan = () => props.session.plan
  const images = () => props.session.images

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

    const current = plan()
    const list = images()
    if (!current || list.length === 0 || w < 2 || h < 2) return

    const scale = Math.min(1, (w - PAD * 2) / current.width, (h - PAD * 2) / current.height)
    const drawWidth = current.width * scale
    const drawHeight = current.height * scale
    const ox = (w - drawWidth) / 2
    const oy = (h - drawHeight) / 2

    drawStitch(
      ctx,
      list.map((image) => image.element),
      current,
      scale,
      ox,
      oy
    )

    ctx.strokeStyle = 'rgba(120,124,136,.32)'
    ctx.lineWidth = 1
    ctx.strokeRect(ox - 0.5, oy - 0.5, drawWidth + 1, drawHeight + 1)
  }

  createEffect(() => {
    width()
    height()
    images()
    plan()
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

      <Show when={images().length === 0}>
        <div class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2">
          <ImagePlus class="size-8 text-muted-foreground/25" strokeWidth={1.4} />
          <p class="text-[13px] leading-5 text-muted-foreground/70">还没有图像</p>
        </div>
      </Show>

      <Show when={images().length > 0 && props.session.busy}>
        <div class="pointer-events-none absolute inset-0 flex items-center justify-center">
          <p class="rounded-[4px] bg-surface/90 px-4 py-2 text-[13px] leading-5 text-muted-foreground shadow-soft">正在处理…</p>
        </div>
      </Show>
    </div>
  )
}
