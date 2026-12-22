import { X } from 'lucide-solid'
import { For } from 'solid-js'
import type { StitchImage } from './stitch-session.svelte'

export default function StitchThumbs(props: {
  images: readonly StitchImage[]
  onRemove: (id: number) => void
}) {
  return (
    <div class="flex flex-col gap-1.5">
      <For each={props.images}>
        {(image) => (
          <div class="flex items-center gap-2.5 rounded-[4px] bg-accent/60 py-1.5 pl-1.5 pr-1.5">
            <img
              class="size-10 shrink-0 rounded-[4px] border border-line object-cover"
              src={image.thumb}
              alt=""
              draggable={false}
            />
            <span class="min-w-0 flex-1 truncate text-[13px] tabular-nums text-muted-foreground">
              {image.width}×{image.height}
            </span>
            <button
              type="button"
              class="grid size-7 shrink-0 place-items-center rounded-[4px] text-muted-foreground/70 outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/25"
              aria-label={`移除 ${image.width}×${image.height} 这张图`}
              onClick={() => props.onRemove(image.id)}
            >
              <X class="size-[18px]" strokeWidth={2} />
            </button>
          </div>
        )}
      </For>
    </div>
  )
}
