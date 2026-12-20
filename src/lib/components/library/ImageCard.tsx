import { createEffect, createSignal, onCleanup, Show } from 'solid-js'
import type { LibraryImage } from '@ipc/contract'
import { imageDrag } from '$lib/stores/image-drag.svelte'
import { cn } from '$lib/utils/cn'
import { observeRange } from '$lib/utils/image-observer'
import { scheduleImageLoad } from '$lib/utils/image-load-queue'
import { mediaUrl } from '$lib/utils/media'

export default function ImageCard(props: {
  image: LibraryImage
  onMenu: (event: MouseEvent) => void
  onOpen: (image: LibraryImage) => void
  masonry?: boolean
}) {
  let card: HTMLDivElement | undefined
  const [loading, setLoading] = createSignal(false)
  const [loaded, setLoaded] = createSignal(false)
  const [dragging, setDragging] = createSignal(false)
  let cancelLoad: (() => void) | null = null
  let releaseSlot: (() => void) | null = null

  const source = () => mediaUrl(props.image.path, 0, props.image.modifiedAt)
  const ratio = () =>
    props.masonry && props.image.width && props.image.height
      ? `${props.image.width} / ${props.image.height}`
      : undefined
  const natural = () => props.masonry && !ratio()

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

  function clearLoad(): void {
    cancelLoad?.()
    cancelLoad = null
    releaseSlot?.()
    releaseSlot = null
    setLoading(false)
    setLoaded(false)
  }

  function finishLoad(): void {
    setLoaded(true)
    releaseSlot?.()
    releaseSlot = null
  }

  createEffect(() => {
    const element = card
    if (!element) return
    onCleanup(
      observeRange(element, (inside) => {
        if (!inside) {
          clearLoad()
          return
        }
        if (loading() || cancelLoad || releaseSlot) return
        cancelLoad = scheduleImageLoad((release) => {
          cancelLoad = null
          releaseSlot = release
          setLoaded(false)
          setLoading(true)
        })
      })
    )
    onCleanup(clearLoad)
  })

  return (
    <div
      ref={card}
      data-card="image"
      role="button"
      tabindex="0"
      aria-label={`查看 ${props.image.name}`}
      class={cn(
        'group relative cursor-pointer overflow-hidden rounded-[4px] border border-line bg-muted/20 outline-none transition-[border-color,opacity] duration-150 focus-visible:ring-2 focus-visible:ring-ring/50',
        props.masonry ? 'w-full' : 'aspect-square',
        dragging() && 'opacity-40'
      )}
      style={{
        'aspect-ratio': ratio(),
        'content-visibility': 'auto',
        'contain-intrinsic-size': props.masonry ? 'auto 240px' : 'auto 160px'
      }}
      draggable="true"
      onDragStart={startDrag}
      onDragEnd={endDrag}
      onClick={() => props.onOpen(props.image)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') props.onOpen(props.image)
      }}
      onContextMenu={(event) => props.onMenu(event)}
    >
      <Show when={loading()}>
        <div
          class={cn(
            'relative overflow-hidden transition-transform duration-300 ease-out group-hover:scale-[1.04]',
            natural() ? 'w-full' : 'size-full'
          )}
        >
          <div
            aria-hidden="true"
            class={cn(
              'pointer-events-none absolute inset-0 scale-110 bg-cover bg-center blur-xl saturate-[1.08]',
              'transition-opacity duration-500 ease-out',
              loaded() ? 'opacity-100' : 'opacity-0'
            )}
            style={{ 'background-image': loaded() ? `url("${source()}")` : 'none' }}
          />

          <img
            src={source()}
            alt={props.image.name}
            draggable="false"
            decoding="async"
            class={cn(
              natural() ? 'relative block h-auto w-full' : 'relative block size-full object-contain',
              'transition-opacity duration-500 ease-out',
              loaded() ? 'opacity-100' : 'opacity-0'
            )}
            onLoad={finishLoad}
            onError={finishLoad}
          />
        </div>
      </Show>
    </div>
  )
}
