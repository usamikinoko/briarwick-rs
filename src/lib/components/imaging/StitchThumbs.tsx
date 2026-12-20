import { X } from 'lucide-solid'
import { For } from 'solid-js'
import type { StitchImage } from './stitch-session.svelte'

export default function StitchThumbs(props: {
  images: readonly StitchImage[]
  onRemove: (id: number) => void
}) {
  return (
    <div class="flex flex-col gap-1">
      <For each={props.images}>
        {(image) => (
          <div class="flex items-center gap-2 rounded-md bg-foreground/[0.035] py-1 pl-1 pr-0.5">
            <img
              class="size-8 shrink-0 rounded-[4px] border border-line object-cover"
              src={image.thumb}
              alt=""
              draggable={false}
            />
            <span class="min-w-0 flex-1 truncate text-[11px] tabular-nums text-muted-foreground">
              {image.width}×{image.height}
            </span>
            <button
              type="button"
              class="grid size-6 shrink-0 place-items-center rounded text-muted-foreground/70 outline-none transition-colors hover:bg-foreground/5 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/25"
              aria-label={`移除 ${image.width}×${image.height} 这张图`}
              onClick={() => props.onRemove(image.id)}
            >
              <X class="size-3.5" strokeWidth={2} />
            </button>
          </div>
        )}
      </For>
    </div>
  )
}
