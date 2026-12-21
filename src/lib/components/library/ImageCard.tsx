import { createEffect, createSignal, onCleanup, Show } from 'solid-js'
import type { LibraryImage } from '@ipc/contract'
import { imageDrag } from '$lib/stores/image-drag.svelte'
import { cn } from '$lib/utils/cn'
import { imageCached, rememberImage } from '$lib/utils/image-cache'
import { observeRange } from '$lib/utils/image-observer'
import { scheduleImageLoad } from '$lib/utils/image-load-queue'
import { mediaUrl } from '$lib/utils/media'

const GRID_THUMB_WIDTH = 480
const MASONRY_THUMB_WIDTH = 640

export default function ImageCard(props: {
  image: LibraryImage
  onMenu: (event: MouseEvent) => void
  onOpen: (image: LibraryImage) => void
  masonry?: boolean
}) {
  let card: HTMLDivElement | undefined
  const source = () =>
    mediaUrl(
      props.image.path,
      props.masonry ? MASONRY_THUMB_WIDTH : GRID_THUMB_WIDTH,
      props.image.modifiedAt
    )
  const cached = () => imageCached(source())
  const initiallyCached = cached()
  const [loading, setLoading] = createSignal(initiallyCached)
  const [loaded, setLoaded] = createSignal(initiallyCached)
  const [reveal, setReveal] = createSignal(!initiallyCached)
  const [dragging, setDragging] = createSignal(false)
  let cancelLoad: (() => void) | null = null
  let releaseSlot: (() => void) | null = null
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

  function clearPending(): void {
    cancelLoad?.()
    cancelLoad = null
    releaseSlot?.()
    releaseSlot = null
    if (!loaded()) setLoading(false)
  }

  function clearLoad(): void {
    clearPending()
    if (!cached()) {
      setLoading(false)
      setLoaded(false)
    }
  }

  function finishLoad(ok: boolean): void {
    if (ok) rememberImage(source())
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
          if (!loaded()) clearPending()
          return
        }
        if (loaded() || loading() || cancelLoad || releaseSlot) return
        cancelLoad = scheduleImageLoad((release) => {
          cancelLoad = null
          releaseSlot = release
          setLoaded(false)
          setReveal(true)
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
      <Show when={loading() || loaded()}>
        <div
          class={cn(
            'relative overflow-hidden transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.035]',
            natural() ? 'w-full' : 'size-full'
          )}
        >
          <div
            aria-hidden="true"
            class={cn(
              'pointer-events-none absolute -inset-6 bg-cover bg-center transition-[opacity,filter] duration-500 ease-out',
              loaded()
                ? 'opacity-60 blur-2xl brightness-95 saturate-[1.15]'
                : 'opacity-80 blur-lg saturate-[1.08]'
            )}
            style={{ 'background-image': `url("${source()}")` }}
          />
          <div
            aria-hidden="true"
            class={cn(
              'pointer-events-none absolute inset-0 bg-gradient-to-b from-background/0 via-background/5 to-background/25 transition-opacity duration-500',
              loaded() ? 'opacity-100' : 'opacity-0'
            )}
          />

          <img
            src={source()}
            alt={props.image.name}
            draggable="false"
            decoding="async"
            class={cn(
              natural() ? 'relative block h-auto w-full' : 'relative block size-full object-contain',
              loaded() ? (reveal() ? 'bw-image-reveal' : 'opacity-100') : 'opacity-0'
            )}
            onLoad={() => finishLoad(true)}
            onError={() => finishLoad(false)}
          />
        </div>
      </Show>
    </div>
  )
}
