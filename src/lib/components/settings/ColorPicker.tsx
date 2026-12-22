import { createEffect, createSignal, onCleanup, onMount } from 'solid-js'
import { Button } from '$lib/components/ui/button'
import { hexToHsv, hslToHsv, hsvToHex, hsvToHsl, type Hsv } from '$lib/utils/color'

export default function ColorPicker(props: {
  initial: string
  onconfirm: (hsl: string) => void
  oncancel: () => void
}) {
  const [color, setColor] = createSignal<Hsv>(hslToHsv(props.initial))
  const [dragging, setDragging] = createSignal<'box' | 'hue' | null>(null)
  const [draft, setDraft] = createSignal(hsvToHex(color()))
  const [editing, setEditing] = createSignal(false)
  let box: HTMLDivElement | undefined
  let hue: HTMLDivElement | undefined

  const hex = () => hsvToHex(color())

  createEffect(() => {
    const value = hex()
    if (editing()) return
    setDraft(value)
  })

  const clamp01 = (value: number): number => Math.min(Math.max(value, 0), 1)

  function pickFromBox(clientX: number, clientY: number): void {
    if (!box) return
    const rect = box.getBoundingClientRect()
    const h = color().h
    setColor({
      h,
      s: clamp01((clientX - rect.left) / rect.width),
      v: 1 - clamp01((clientY - rect.top) / rect.height)
    })
  }

  function pickFromHue(clientX: number): void {
    if (!hue) return
    const rect = hue.getBoundingClientRect()
    setColor((current) => ({
      ...current,
      h: (clamp01((clientX - rect.left) / rect.width) * 360) % 360
    }))
  }

  function onMove(event: PointerEvent): void {
    if (dragging() === 'box') pickFromBox(event.clientX, event.clientY)
    else if (dragging() === 'hue') pickFromHue(event.clientX)
  }

  function stopDrag(): void {
    setDragging(null)
  }

  function typeHex(value: string): void {
    setDraft(value)
    const next = hexToHsv(value)
    if (next) setColor(next)
  }

  function confirm(): void {
    props.onconfirm(hsvToHsl(color()))
  }

  onMount(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') props.oncancel()
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', stopDrag)
    window.addEventListener('pointercancel', stopDrag)
    window.addEventListener('keydown', onKeyDown)
    onCleanup(() => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', stopDrag)
      window.removeEventListener('pointercancel', stopDrag)
      window.removeEventListener('keydown', onKeyDown)
    })
  })

  return (
    <div
      class="fixed inset-0 z-overlay flex items-center justify-center bg-black/30 backdrop-blur-[2px]"
      role="presentation"
      onClick={(event) => event.target === event.currentTarget && props.oncancel()}
    >
      <div
        class="w-80 rounded-[4px] border border-line bg-surface p-5 shadow-floating"
        role="dialog"
        aria-label="自定义主题色"
      >
        <p class="text-[15px] font-semibold leading-6 text-foreground">自定义主题色</p>

        <div
          ref={(el) => {
            box = el
          }}
          class="relative mt-3 h-40 w-full cursor-crosshair touch-none rounded-[4px]"
          style={`background:
        linear-gradient(to top, #000, hsl(0 0% 0% / 0)),
        linear-gradient(to right, #fff, hsl(0 0% 100% / 0)),
        hsl(${color().h} 100% 50%)`}
          role="slider"
          aria-label="饱和度与明度"
          aria-valuenow={Math.round(color().s * 100)}
          aria-valuemin="0"
          aria-valuemax="100"
          aria-valuetext={`饱和度 ${Math.round(color().s * 100)}%，明度 ${Math.round(color().v * 100)}%`}
          tabindex="0"
          onPointerDown={(event) => {
            setDragging('box')
            event.currentTarget.setPointerCapture(event.pointerId)
            pickFromBox(event.clientX, event.clientY)
          }}
        >
          <span
            class="pointer-events-none absolute size-[18px] -translate-x-1/2 -translate-y-1/2 rounded-[2px] border-2 border-white shadow-[0_0_0_1px_hsl(0_0%_0%/0.35)]"
            style={`left: ${color().s * 100}%; top: ${(1 - color().v) * 100}%; background: ${hex()}`}
          ></span>
        </div>

        <div
          ref={(el) => {
            hue = el
          }}
          class="relative mt-3 h-3.5 w-full cursor-pointer touch-none rounded-[2px]"
          style="background: linear-gradient(to right, hsl(0 100% 50%), hsl(60 100% 50%), hsl(120 100% 50%), hsl(180 100% 50%), hsl(240 100% 50%), hsl(300 100% 50%), hsl(360 100% 50%))"
          role="slider"
          aria-label="色相"
          aria-valuenow={Math.round(color().h)}
          aria-valuemin="0"
          aria-valuemax="360"
          aria-valuetext={`${Math.round(color().h)} 度`}
          tabindex="0"
          onPointerDown={(event) => {
            setDragging('hue')
            event.currentTarget.setPointerCapture(event.pointerId)
            pickFromHue(event.clientX)
          }}
        >
          <span
            class="pointer-events-none absolute top-1/2 size-[18px] -translate-x-1/2 -translate-y-1/2 rounded-[2px] border-2 border-white shadow-[0_0_0_1px_hsl(0_0%_0%/0.3)]"
            style={`left: ${(color().h / 360) * 100}%; background: hsl(${color().h} 100% 50%)`}
          ></span>
        </div>

        <div class="mt-4 flex items-center gap-3">
          <span
            class="size-6 shrink-0 rounded-[4px] border border-line"
            style={`background: ${hex()}`}
          ></span>
          <input
            class="h-8 w-32 min-w-0 rounded-[4px] border border-line bg-surface px-2.5 font-mono text-[14px] leading-5 uppercase tabular-nums text-foreground outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/15"
            value={draft()}
            aria-label="十六进制色号"
            placeholder="#66CCFF"
            maxlength="7"
            spellcheck="false"
            autocomplete="off"
            onInput={(event) => typeHex(event.currentTarget.value)}
            onFocus={() => setEditing(true)}
            onBlur={() => {
              setEditing(false)
              setDraft(hex())
            }}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return
              event.preventDefault()
              confirm()
            }}
          />
          <p class="min-w-0 truncate text-[14px] leading-4 text-muted-foreground">3 位或 6 位</p>
        </div>

        <div class="mt-5 flex justify-end gap-2.5">
          <Button variant="outline" size="sm" class="min-w-14" onClick={props.oncancel}>
            取消
          </Button>
          <Button variant="solid" size="sm" class="min-w-14" onClick={confirm}>
            确定
          </Button>
        </div>
      </div>
    </div>
  )
}
