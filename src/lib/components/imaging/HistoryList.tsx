import { Trash } from 'lucide-solid'
import { For, Show } from 'solid-js'
import { contextMenu } from '$lib/stores/context-menu.svelte'
import type { HistoryItem } from './history'
import { shortDate } from './image-canvas'

export function HistoryList(props: {
  items: readonly HistoryItem[]
  onOpen: (id: string) => void
  onRemove: (id: string) => void
}) {
  function onMenu(event: MouseEvent, id: string): void {
    event.preventDefault()
    contextMenu.show(event, [{ label: '删除', icon: Trash, onSelect: () => props.onRemove(id) }])
  }

  return (
    <div class="flex flex-col gap-0.5">
      <Show when={props.items.length === 0}>
        <p class="px-1 py-1.5 text-[11px] text-muted-foreground/60">还没有上传记录</p>
      </Show>

      <For each={props.items}>
        {(item) => (
          <button
            type="button"
            class="flex items-center gap-2 rounded-md px-1 py-1 text-left outline-none transition-colors hover:bg-foreground/5 focus-visible:bg-foreground/5"
            onClick={() => props.onOpen(item.id)}
            onContextMenu={(event) => onMenu(event, item.id)}
          >
            <img
              class="size-9 shrink-0 rounded-[4px] border border-line object-cover"
              src={item.thumb}
              alt=""
              draggable={false}
            />
            <span class="flex min-w-0 flex-col">
              <span class="truncate text-[11.5px] tabular-nums text-foreground">{item.width}×{item.height}</span>
              <span class="truncate text-[10.5px] tabular-nums text-muted-foreground/80">{shortDate(item.at)}</span>
            </span>
          </button>
        )}
      </For>
    </div>
  )
}

export default HistoryList
