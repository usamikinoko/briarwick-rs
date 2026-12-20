import { createEffect, createSignal, onCleanup, Show } from 'solid-js'
import type { LibraryImage } from '@ipc/contract'
import { imageDrag } from '$lib/stores/image-drag.svelte'
import { cn } from '$lib/utils/cn'
import { mediaUrl } from '$lib/utils/media'

export default function ImageCard(props: {
  image: LibraryImage
  onMenu: (event: MouseEvent) => void
  onOpen: (image: LibraryImage) => void
  revealed?: boolean
  delay?: number
  masonry?: boolean
}) {
  let card: HTMLDivElement | undefined
  const [visible, setVisible] = createSignal(false)
  const [loaded, setLoaded] = createSignal(false)
  const [enter, setEnter] = createSignal(false)
  const [dragging, setDragging] = createSignal(false)

  const preview = () => mediaUrl(props.image.path, 400, props.image.modifiedAt)
  const backdrop = () => mediaUrl(props.image.path, 48, props.image.modifiedAt)
  const ratio = () =>
    props.masonry && props.image.width && props.image.height
      ? `${props.image.width} / ${props.image.height}`
      : undefined

  function startDrag(event: DragEvent): void {
    setDragging(true)
    imageDrag.start(props.image.path)
    event.dataTransfer?.setData('application/x-briarwick-image', props.image.path)
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
  }

  function endDrag(): void {
    setDragging(false)
    imageDrag.end()
  }

  createEffect(() => {
    if (!props.revealed) return
    setVisible(true)
    setEnter(true)
  })

  createEffect(() => {
    const element = card
    if (!element || visible()) return

    const rect = element.getBoundingClientRect()
    const margin = 480
    if (rect.height > 0 && rect.bottom > -margin && rect.top < window.innerHeight + margin) {
      setVisible(true)
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        setVisible(true)
        observer.disconnect()
      },
      { rootMargin: `${margin}px` }
    )

    observer.observe(element)
    onCleanup(() => observer.disconnect())
  })

  createEffect(() => {
    if (!visible() || props.revealed) return
    const timer = setTimeout(() => setEnter(true), props.delay ?? 0)
    onCleanup(() => clearTimeout(timer))
  })

  return (
    <div
      ref={card}
      data-card="image"
      role="button"
      tabindex="0"
      aria-label={`查看 ${props.image.name}`}
      class={cn(
        'group relative cursor-pointer overflow-hidden rounded-[4px] border border-line bg-muted/30 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50',
        props.masonry ? 'w-full' : 'aspect-square',
        dragging() && 'opacity-40'
      )}
      style={{ 'aspect-ratio': ratio() }}
      draggable="true"
      onDragStart={startDrag}
      onDragEnd={endDrag}
      onClick={() => props.onOpen(props.image)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') props.onOpen(props.image)
      }}
      onContextMenu={(event) => props.onMenu(event)}
    >
      <Show when={visible()}>
        <Show when={!props.masonry}>
          <div
            class="absolute inset-0 bg-cover bg-center transition-[opacity,transform] duration-300 ease-out group-hover:scale-[1.05]"
            style={{ 'background-image': `url('${backdrop()}')`, opacity: enter() ? '0.45' : '0' }}
            aria-hidden="true"
          />
        </Show>

        <img
          src={preview()}
          alt={props.image.name}
          draggable="false"
          decoding="async"
          class={cn(
            'relative transition-[opacity,transform] duration-300 ease-out group-hover:scale-[1.05]',
            props.masonry ? 'h-auto w-full' : 'size-full object-contain',
            (!loaded() || !enter()) && 'opacity-0'
          )}
          onLoad={() => setLoaded(true)}
        />
      </Show>
    </div>
  )
}
