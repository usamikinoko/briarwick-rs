import { ImagePlus } from 'lucide-solid'
import { createEffect, createSignal, onCleanup, onMount, Show } from 'solid-js'
import { preference } from '$lib/stores/usage.svelte'
import { aspectOf, fitRect, type Rect } from './crop-params'
import type { CropSession } from './crop-session.svelte'

type Corner = 'nw' | 'ne' | 'sw' | 'se'
const CORNERS: Corner[] = ['nw', 'ne', 'sw', 'se']
const PAD = 24

export default function CropStage(props: { session: CropSession }) {
  let host: HTMLDivElement | undefined
  let canvas: HTMLCanvasElement | undefined
  const [width, setWidth] = createSignal(0)
  const [height, setHeight] = createSignal(0)
  const [cursor, setCursor] = createSignal('default')

  let drag: null | {
    readonly mode: 'move' | 'resize'
    readonly corner?: Corner
    readonly start: { x: number; y: number }
    readonly origin: Rect
  } = null

  let view = { scale: 1, ox: 0, oy: 0 }

  const image = () => props.session.image
  const rect = () => props.session.rect

  function layout(): { scale: number } | null {
    const element = image()?.element
    if (!element || width() < 2 || height() < 2) return null

    const w = width()
    const h = height()
    const scale = Math.min((w - PAD * 2) / element.naturalWidth, (h - PAD * 2) / element.naturalHeight)
    return { scale: scale > 0 ? scale : 1 }
  }

  function paint(): void {
    const element = image()?.element
    const box = layout()
    const target = canvas
    if (!target) return

    const ctx = target.getContext('2d')
    if (!ctx) return

    if (!element || !box) {
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, target.width, target.height)
      return
    }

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

    const scale = box.scale
    const ox = (w - element.naturalWidth * scale) / 2
    const oy = (h - element.naturalHeight * scale) / 2
    view = { scale, ox, oy }

    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(element, ox, oy, element.naturalWidth * scale, element.naturalHeight * scale)

    const selection = rect()
    if (!selection) return

    const x = ox + selection.x * scale
    const y = oy + selection.y * scale
    const sw = selection.w * scale
    const sh = selection.h * scale
    const circle = props.session.params.shape === 'circle'

    ctx.save()
    ctx.fillStyle = 'rgba(16,18,24,.5)'
    ctx.beginPath()
    ctx.rect(0, 0, w, h)
    if (circle) ctx.ellipse(x + sw / 2, y + sh / 2, sw / 2, sh / 2, 0, 0, Math.PI * 2)
    else ctx.rect(x, y, sw, sh)
    ctx.fill('evenodd')
    ctx.restore()

    ctx.save()
    ctx.lineWidth = 1.5
    ctx.strokeStyle = 'rgba(255,255,255,.95)'
    ctx.beginPath()
    if (circle) ctx.ellipse(x + sw / 2, y + sh / 2, sw / 2, sh / 2, 0, 0, Math.PI * 2)
    else ctx.rect(x, y, sw, sh)
    ctx.stroke()
    ctx.lineWidth = 1
    ctx.strokeStyle = 'rgba(18,22,32,.45)'
    ctx.setLineDash([6, 5])
    ctx.stroke()
    ctx.restore()

    ctx.save()
    ctx.fillStyle = '#fff'
    ctx.strokeStyle = `hsl(${preference.primaryColor})`
    ctx.lineWidth = 1.4
    for (const corner of CORNERS) {
      const point = cornerPoint(corner, { x, y, w: sw, h: sh })
      ctx.beginPath()
      ctx.rect(point.x - 4.5, point.y - 4.5, 9, 9)
      ctx.fill()
      ctx.stroke()
    }
    ctx.restore()
  }

  function cornerPoint(corner: Corner, box: { x: number; y: number; w: number; h: number }): { x: number; y: number } {
    const right = box.x + box.w
    const bottom = box.y + box.h
    if (corner === 'nw') return { x: box.x, y: box.y }
    if (corner === 'ne') return { x: right, y: box.y }
    if (corner === 'sw') return { x: box.x, y: bottom }
    return { x: right, y: bottom }
  }

  createEffect(() => {
    width()
    height()
    image()
    rect()
    props.session.params.shape
    preference.primaryColor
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

  function toImage(event: PointerEvent): { x: number; y: number } {
    const box = canvas?.getBoundingClientRect()
    if (!box) return { x: 0, y: 0 }
    return {
      x: (event.clientX - box.left - view.ox) / view.scale,
      y: (event.clientY - box.top - view.oy) / view.scale
    }
  }

  function cornerAt(point: { x: number; y: number }): Corner | null {
    const selection = rect()
    if (!selection) return null

    const tolerance = 8 / view.scale
    for (const corner of CORNERS) {
      const handle = cornerPoint(corner, selection)
      if (Math.abs(point.x - handle.x) < tolerance && Math.abs(point.y - handle.y) < tolerance) {
        return corner
      }
    }
    return null
  }

  function inside(point: { x: number; y: number }): boolean {
    const selection = rect()
    if (!selection) return false
    return (
      point.x > selection.x &&
      point.x < selection.x + selection.w &&
      point.y > selection.y &&
      point.y < selection.y + selection.h
    )
  }

  function onDown(event: PointerEvent): void {
    const selection = rect()
    const element = image()?.element
    if (!selection || !element || props.session.busy) return

    canvas?.setPointerCapture(event.pointerId)
    const point = toImage(event)
    const corner = cornerAt(point)

    if (corner) {
      drag = { mode: 'resize', corner, start: point, origin: selection }
      return
    }
    if (inside(point)) drag = { mode: 'move', start: point, origin: selection }
  }

  function onMove(event: PointerEvent): void {
    const selection = rect()
    const element = image()?.element
    if (!selection || !element) return

    const point = toImage(event)

    if (!drag) {
      const corner = cornerAt(point)
      setCursor(
        corner
          ? corner === 'nw' || corner === 'se'
            ? 'nwse-resize'
            : 'nesw-resize'
          : inside(point)
            ? 'move'
            : 'default'
      )
      return
    }

    if (drag.mode === 'move') {
      const x = clamp(drag.origin.x + (point.x - drag.start.x), 0, element.naturalWidth - selection.w)
      const y = clamp(drag.origin.y + (point.y - drag.start.y), 0, element.naturalHeight - selection.h)
      props.session.setRect({ x, y, w: selection.w, h: selection.h })
      return
    }

    const corner = drag.corner ?? 'se'
    const origin = drag.origin
    const aspect = aspectOf(props.session.params)
    const anchorX = corner === 'nw' || corner === 'sw' ? origin.x + origin.w : origin.x
    const anchorY = corner === 'nw' || corner === 'ne' ? origin.y + origin.h : origin.y
    const rightward = corner === 'ne' || corner === 'se'
    const downward = corner === 'sw' || corner === 'se'

    let w = Math.max(Math.abs(point.x - anchorX), 1)
    let h = Math.max(Math.abs(point.y - anchorY), 1)
    const side = Math.max(w, h * aspect)
    w = side
    h = side / aspect

    const maxW = rightward ? element.naturalWidth - anchorX : anchorX
    const maxH = downward ? element.naturalHeight - anchorY : anchorY
    const scale = Math.min(1, maxW / w, maxH / h)
    w *= scale
    h *= scale

    props.session.setRect(
      fitRect(
        { x: rightward ? anchorX : anchorX - w, y: downward ? anchorY : anchorY - h, w, h },
        aspect,
        element.naturalWidth,
        element.naturalHeight
      )
    )
  }

  function onUp(): void {
    drag = null
  }

  function clamp(value: number, low: number, high: number): number {
    return Math.min(Math.max(value, low), high)
  }

  return (
    <div ref={host} class="relative min-h-0 flex-1 overflow-hidden bg-stage">
      <canvas
        ref={canvas}
        class="absolute inset-0 size-full"
        style={{ cursor: cursor() }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      />

      <Show when={!image()}>
        <div class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2">
          <ImagePlus class="size-8 text-muted-foreground/25" strokeWidth={1.4} />
          <p class="text-[13px] text-muted-foreground/70">还没有图像</p>
        </div>
      </Show>

      <Show when={image() && props.session.busy}>
        <div class="pointer-events-none absolute inset-0 flex items-center justify-center">
          <p class="rounded-[4px] bg-surface/90 px-4 py-2 text-[13px] leading-5 text-muted-foreground shadow-soft">正在处理…</p>
        </div>
      </Show>
    </div>
  )
}
