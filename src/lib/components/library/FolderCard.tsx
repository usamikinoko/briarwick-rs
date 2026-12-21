import { Image as ImageIcon } from 'lucide-solid'
import { createEffect, createSignal, onCleanup, Show } from 'solid-js'
import type { FolderPreviewImage, LibraryFolder } from '@ipc/contract'
import { cn } from '$lib/utils/cn'
import { imageCached, rememberImage } from '$lib/utils/image-cache'
import { observeRange } from '$lib/utils/image-observer'
import { scheduleImageLoad } from '$lib/utils/image-load-queue'
import { mediaUrl } from '$lib/utils/media'

function Placeholder() {
  return (
    <span class="grid size-full place-items-center bg-muted/60 text-muted-foreground/45">
      <ImageIcon class="size-5" strokeWidth={1.6} />
    </span>
  )
}

function PreviewSlot(props: { image?: FolderPreviewImage; class: string }) {
  let slot: HTMLSpanElement | undefined
  const source = () => {
    const image = props.image
    return image ? mediaUrl(image.path, 400, image.modifiedAt) : ''
  }
  const initialUrl = source()
  const initiallyCached = Boolean(initialUrl) && imageCached(initialUrl)
  const [loading, setLoading] = createSignal(initiallyCached)
  const [loaded, setLoaded] = createSignal(initiallyCached)
  const [reveal, setReveal] = createSignal(false)
  let cancelLoad: (() => void) | null = null
  let releaseSlot: (() => void) | null = null
  let activePath = initialUrl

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

  function cached(): boolean {
    const url = source()
    return Boolean(url) && imageCached(url)
  }

  createEffect(() => {
    const element = slot
    const url = source()
    if (!element || !url) return
    if (url !== activePath) {
      activePath = url
      cancelLoad?.()
      cancelLoad = null
      releaseSlot?.()
      releaseSlot = null
      const isCached = imageCached(url)
      setLoaded(isCached)
      setLoading(isCached)
      setReveal(false)
    }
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
    <span
      ref={slot}
      class={cn(
        'absolute left-1/2 top-1/2 aspect-[3/4] overflow-hidden rounded-[4px] border border-line bg-surface shadow-[0_3px_8px_-3px_hsl(0_0%_0%/0.35)]',
        props.class
      )}
    >
      <Show when={props.image} fallback={<Placeholder />}>
        <Show when={loading() || loaded()} fallback={<Placeholder />}>
          <span class="relative block size-full overflow-hidden">
            <span
              aria-hidden="true"
              class={cn(
                'pointer-events-none absolute -inset-2 bg-cover bg-center transition-[opacity,filter] duration-500 ease-out',
                loaded()
                  ? 'opacity-60 blur-xl brightness-95 saturate-[1.15]'
                  : 'opacity-80 blur-lg saturate-[1.08]'
              )}
              style={{ 'background-image': `url("${source()}")` }}
            />
            <span
              aria-hidden="true"
              class={cn(
                'pointer-events-none absolute inset-0 bg-gradient-to-b from-background/0 via-background/5 to-background/25 transition-opacity duration-500',
                loaded() ? 'opacity-100' : 'opacity-0'
              )}
            />
            <img
              src={source()}
              alt=""
              draggable={false}
              decoding="async"
              class={cn(
                'relative block size-full object-cover',
                loaded() ? (reveal() ? 'bw-image-reveal' : 'opacity-100') : 'opacity-0'
              )}
              onLoad={() => finishLoad(true)}
              onError={() => finishLoad(false)}
            />
          </span>
        </Show>
      </Show>
    </span>
  )
}

export default function FolderCard(props: {
  folder: LibraryFolder
  onOpen: (path: string) => void
  onMenu: (event: MouseEvent) => void
}) {
  const previews = () => props.folder.previewImages ?? []
  const center = () => previews()[0]
  const left = () => previews()[1]
  const right = () => previews()[2]

  return (
    <button
      type="button"
      data-card="folder"
      class="group relative flex aspect-square flex-col items-center justify-center gap-1.5 rounded-[4px] p-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
      onClick={() => props.onOpen(props.folder.path)}
      onContextMenu={(event) => props.onMenu(event)}
    >
      <span class="pointer-events-none relative flex min-h-0 w-full flex-1 items-center justify-center">
        <span class="relative flex h-full w-full items-center justify-center transition-transform duration-300 ease-out group-hover:-translate-y-1 group-hover:scale-[1.03]">
          <PreviewSlot
            image={right()}
            class="z-10 h-[74%] -translate-x-[15%] -translate-y-1/2 rotate-[7deg] transition-transform duration-300 ease-out group-hover:-translate-x-[7%] group-hover:rotate-[9deg]"
          />
          <PreviewSlot
            image={left()}
            class="z-20 h-[74%] -translate-x-[85%] -translate-y-1/2 -rotate-[7deg] transition-transform duration-300 ease-out group-hover:-translate-x-[93%] group-hover:-rotate-[9deg]"
          />
          <PreviewSlot
            image={center()}
            class="z-30 h-[86%] -translate-x-1/2 -translate-y-1/2"
          />
        </span>
      </span>

      <span class="pointer-events-none relative z-30 flex w-full shrink-0 items-center justify-center gap-1.5 px-1">
        <span class="inline-flex h-[22px] min-w-0 max-w-[calc(100%-3rem)] items-center rounded-[4px] border border-line-strong bg-muted px-2 shadow-[0_2px_8px_-2px_hsl(0_0%_0%/0.32)] backdrop-blur-sm">
          <span class="truncate text-[11px] font-medium leading-none text-foreground">
            {props.folder.name}
          </span>
        </span>
        <span class="inline-flex h-[22px] shrink-0 items-center rounded-[4px] border border-line-strong bg-muted px-2 text-[11px] leading-none tabular-nums text-foreground/80 shadow-[0_2px_8px_-2px_hsl(0_0%_0%/0.32)] backdrop-blur-sm">
          {props.folder.imageCount}
        </span>
      </span>
    </button>
  )
}
