import { createSignal, onCleanup, onMount, Show } from 'solid-js'

const HIDE_DELAY = 900
const THUMB_WIDTH = 4
const TRACK_INSET = 4
const MIN_THUMB = 28

function scrollable(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof HTMLElement)) return null
  if (target === document.documentElement || target === document.body) return null
  if (target.closest('[data-no-overlay-scroll]')) return null
  if (target.scrollHeight <= target.clientHeight + 1) return null
  const overflow = getComputedStyle(target).overflowY
  if (overflow !== 'auto' && overflow !== 'scroll' && overflow !== 'overlay') return null
  return target
}

export function OverlayScrollbar() {
  let thumb: HTMLDivElement | undefined
  let active: HTMLElement | null = null
  let hideTimer: ReturnType<typeof setTimeout> | null = null
  let frame = 0
  let dragging: {
    startY: number
    startScroll: number
    track: number
    thumb: number
    maxScroll: number
  } | null = null
  const [visible, setVisible] = createSignal(false)

  function metrics(target: HTMLElement) {
    const rect = target.getBoundingClientRect()
    const track = Math.max(0, rect.height - TRACK_INSET * 2)
    const thumbHeight = Math.min(
      track || rect.height,
      Math.max(MIN_THUMB, track * (target.clientHeight / target.scrollHeight))
    )
    const maxScroll = Math.max(1, target.scrollHeight - target.clientHeight)
    const maxTop = Math.max(0, track - thumbHeight)
    const top = TRACK_INSET + (target.scrollTop / maxScroll) * maxTop
    return { rect, track, thumbHeight, maxScroll, maxTop, top }
  }

  function paint(target: HTMLElement): void {
    if (!thumb) return
    const { rect, thumbHeight, top } = metrics(target)
    const left = Math.max(0, rect.right - THUMB_WIDTH - 4)
    thumb.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(rect.top + top)}px, 0)`
    thumb.style.height = `${Math.round(thumbHeight)}px`
  }

  function armHide(): void {
    if (hideTimer) clearTimeout(hideTimer)
    hideTimer = setTimeout(() => {
      hideTimer = null
      if (dragging) return
      setVisible(false)
    }, HIDE_DELAY)
  }

  function track(target: HTMLElement): void {
    active = target
    setVisible(true)
    if (thumb) paint(target)
    else
      requestAnimationFrame(() => {
        if (thumb && active === target) paint(target)
      })
    armHide()
  }

  function onScroll(event: Event): void {
    if (dragging) return
    const target = scrollable(event.target)
    if (!target) return
    if (frame) cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => {
      frame = 0
      track(target)
    })
  }

  function onPointerDown(event: PointerEvent): void {
    if (!active || !thumb) return
    const { track: trackHeight, thumbHeight, maxScroll, maxTop } = metrics(active)
    dragging = {
      startY: event.clientY,
      startScroll: active.scrollTop,
      track: trackHeight,
      thumb: thumbHeight,
      maxScroll
    }
    if (maxTop <= 0) return
    thumb.setPointerCapture(event.pointerId)
    setVisible(true)
    if (hideTimer) clearTimeout(hideTimer)
    event.preventDefault()
  }

  function onPointerMove(event: PointerEvent): void {
    if (!dragging || !active) return
    const { track: trackHeight, thumb: thumbHeight, maxScroll } = dragging
    const maxTop = Math.max(1, trackHeight - thumbHeight)
    const delta = ((event.clientY - dragging.startY) / maxTop) * maxScroll
    active.scrollTop = dragging.startScroll + delta
    paint(active)
  }

  function onPointerUp(event: PointerEvent): void {
    if (!dragging) return
    dragging = null
    if (thumb?.hasPointerCapture(event.pointerId)) thumb.releasePointerCapture(event.pointerId)
    armHide()
  }

  function onResize(): void {
    if (active && visible()) paint(active)
  }

  onMount(() => {
    document.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', onResize)
    onCleanup(() => {
      document.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', onResize)
      if (hideTimer) clearTimeout(hideTimer)
      if (frame) cancelAnimationFrame(frame)
    })
  })

  return (
    <Show when={visible()}>
      <div
        ref={thumb}
        class="fixed left-0 top-0 z-[120] w-1 rounded-[2px] bg-foreground/30 opacity-90 shadow-sm transition-[background-color,opacity] duration-150 hover:bg-foreground/45"
        style={{ width: `${THUMB_WIDTH}px`, 'will-change': 'transform' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      />
    </Show>
  )
}
