import { createEffect, createSignal, onCleanup, Show } from 'solid-js'
import type { LibraryImage } from '@ipc/contract'
import { imageDrag } from '$lib/stores/image-drag.svelte'
import { cn } from '$lib/utils/cn'
import { observeRange } from '$lib/utils/image-observer'
import { mediaUrl } from '$lib/utils/media'

export default function ImageCard(props: {
  image: LibraryImage
  onMenu: (event: MouseEvent) => void
  onOpen: (image: LibraryImage) => void
  masonry?: boolean
}) {
  let card: HTMLDivElement | undefined
  const [near, setNear] = createSignal(false)
  const [lowLoaded, setLowLoaded] = createSignal(false)
  const [previewRequested, setPreviewRequested] = createSignal(false)
  const [previewLoaded, setPreviewLoaded] = createSignal(false)
  const [dragging, setDragging] = createSignal(false)

  const low = () => mediaUrl(props.image.path, 48, props.image.modifiedAt)
  const preview = () => mediaUrl(props.image.path, 400, props.image.modifiedAt)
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

  function lowReady(): void {
    setLowLoaded(true)
    setPreviewRequested(true)
  }

  createEffect(() => {
    const element = card
    if (!element) return
    onCleanup(
      observeRange(element, (inside) => {
        setNear(inside)
        if (inside) return
        setLowLoaded(false)
        setPreviewRequested(false)
        setPreviewLoaded(false)
      })
    )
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
      <Show when={near()}>
        <div
          class={cn(
            'relative transition-transform duration-300 ease-out group-hover:scale-[1.05]',
            natural() ? 'w-full' : 'size-full'
          )}
        >
          <img
            src={low()}
            alt={props.image.name}
            draggable="false"
            decoding="async"
            class={cn(
              natural() ? 'block h-auto w-full' : 'block size-full object-contain',
              'transition-opacity duration-200 ease-out',
              lowLoaded() ? 'opacity-100' : 'opacity-0'
            )}
            onLoad={lowReady}
            onError={lowReady}
          />

          <Show when={previewRequested()}>
            <img
              src={preview()}
              alt=""
              aria-hidden="true"
              draggable="false"
              decoding="async"
              class={cn(
                'absolute inset-0 size-full object-contain transition-opacity duration-200 ease-out',
                previewLoaded() ? 'opacity-100' : 'opacity-0'
              )}
              onLoad={() => setPreviewLoaded(true)}
              onError={() => setPreviewLoaded(true)}
            />
          </Show>
        </div>
      </Show>
    </div>
  )
}
