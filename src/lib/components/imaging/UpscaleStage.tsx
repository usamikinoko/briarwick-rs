import { ImagePlus } from 'lucide-solid'
import { createEffect, createSignal, onCleanup, onMount, Show } from 'solid-js'
import { cn } from '$lib/utils/cn'
import ProgressBar from './ProgressBar'
import type { UpscaleSession } from './upscale-session.svelte'

const PAD = 24
const HANDLE = 9

export default function UpscaleStage(props: { session: UpscaleSession }) {
  let host: HTMLDivElement | undefined
  let canvas: HTMLCanvasElement | undefined
  const [width, setWidth] = createSignal(0)
  const [height, setHeight] = createSignal(0)
  let dragging = false

  let frame = { x: 0, y: 0, w: 0, h: 0 }

  const source = () => props.session.image?.element ?? null
  const result = () => props.session.result?.element ?? null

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

    const base = source()
    if (!base || w < 2 || h < 2) {
      frame = { x: 0, y: 0, w: 0, h: 0 }
      return
    }

    const after = result()
    const unit = after
      ? { width: after.naturalWidth, height: after.naturalHeight }
      : { width: base.naturalWidth, height: base.naturalHeight }
    const scale = Math.min(1, (w - PAD * 2) / unit.width, (h - PAD * 2) / unit.height)
    const drawWidth = unit.width * scale
    const drawHeight = unit.height * scale
    const ox = (w - drawWidth) / 2
    const oy = (h - drawHeight) / 2

    const left = Math.max(PAD, ox)
    const right = Math.min(w - PAD, ox + drawWidth)
    const top = Math.max(PAD, oy)
    const bottom = Math.min(h - PAD, oy + drawHeight)
    frame = { x: left, y: top, w: Math.max(1, right - left), h: Math.max(1, bottom - top) }

    ctx.imageSmoothingQuality = 'high'
    const splitX = left + (right - left) * props.session.split

    if (after) {
      ctx.save()
      ctx.beginPath()
      ctx.rect(ox, oy, splitX - ox, drawHeight)
      ctx.clip()
      ctx.drawImage(base, ox, oy, drawWidth, drawHeight)
      ctx.restore()

      ctx.save()
      ctx.beginPath()
      ctx.rect(splitX, oy, ox + drawWidth - splitX, drawHeight)
      ctx.clip()
      ctx.drawImage(after, ox, oy, drawWidth, drawHeight)
      ctx.restore()
    } else {
      ctx.drawImage(base, ox, oy, drawWidth, drawHeight)
    }

    ctx.strokeStyle = 'rgba(120,124,136,.32)'
    ctx.lineWidth = 1
    ctx.strokeRect(left - 0.5, top - 0.5, right - left + 1, bottom - top + 1)

    if (!after) return

    ctx.strokeStyle = 'rgba(255,255,255,.92)'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(splitX, top)
    ctx.lineTo(splitX, bottom)
    ctx.stroke()

    const handleY = (top + bottom) / 2
    ctx.fillStyle = 'rgba(24,26,32,.82)'
    ctx.beginPath()
    ctx.arc(splitX, handleY, HANDLE, 0, Math.PI * 2)
    ctx.fill()

    ctx.strokeStyle = 'rgba(255,255,255,.95)'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(splitX - 3.2, handleY - 3)
    ctx.lineTo(splitX - 3.2, handleY + 3)
    ctx.moveTo(splitX + 3.2, handleY - 3)
    ctx.lineTo(splitX + 3.2, handleY + 3)
    ctx.stroke()
  }

  createEffect(() => {
    width()
    height()
    source()
    result()
    props.session.split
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

  function move(event: PointerEvent): void {
    const element = event.currentTarget as HTMLElement
    if (frame.w <= 0) return
    const box = element.getBoundingClientRect()
    props.session.setSplit((event.clientX - box.left - frame.x) / frame.w)
  }

  function onDown(event: PointerEvent): void {
    if (!result()) return
    dragging = true
    ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
    move(event)
  }

  function onMove(event: PointerEvent): void {
    if (!dragging) return
    move(event)
  }

  function onUp(event: PointerEvent): void {
    dragging = false
    ;(event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId)
  }

  function onKey(event: KeyboardEvent): void {
    if (!result()) return
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    const step = event.shiftKey ? 0.1 : 0.02
    props.session.setSplit(props.session.split + (event.key === 'ArrowRight' ? step : -step))
  }

  return (
    <div
      ref={host}
      class={cn('relative min-h-0 flex-1 overflow-hidden bg-stage', result() !== null && 'cursor-ew-resize')}
      role="slider"
      aria-label="前后对比分割线"
      aria-valuemin="0"
      aria-valuemax="100"
      aria-valuenow={Math.round(props.session.split * 100)}
      tabindex={result() ? 0 : -1}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onKeyDown={onKey}
    >
      <canvas ref={canvas} class="absolute inset-0 size-full" />

      <Show when={!source()}>
        <div class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2">
          <ImagePlus class="size-8 text-muted-foreground/25" strokeWidth={1.4} />
          <p class="text-[13px] leading-5 text-muted-foreground/70">还没有图像</p>
        </div>
      </Show>

      <Show when={result()}>
        <span class="pointer-events-none absolute left-3 top-2 rounded-[4px] bg-surface/85 px-2.5 py-1.5 text-[13px] leading-5 text-muted-foreground">原图</span>
        <span class="pointer-events-none absolute right-3 top-2 rounded-[4px] bg-surface/85 px-2.5 py-1.5 text-[13px] leading-5 text-foreground">
          提升 {props.session.factor}×
        </span>
      </Show>

      <Show when={props.session.busy}>
        <div class="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div class="rounded-[4px] border border-line bg-surface/95 px-4 py-3 shadow-sm">
            <ProgressBar value={props.session.progress} label="正在提升清晰度" />
          </div>
        </div>
      </Show>
    </div>
  )
}
