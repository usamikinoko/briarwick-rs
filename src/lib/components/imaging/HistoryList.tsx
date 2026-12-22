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
    <div class="flex flex-col gap-1.5">
      <Show when={props.items.length === 0}>
        <p class="px-2 py-2.5 text-[14px] leading-5 text-muted-foreground">还没有上传记录</p>
      </Show>

      <For each={props.items}>
        {(item) => (
          <button
            type="button"
            class="flex items-center gap-3 rounded-[4px] p-2.5 text-left outline-none transition-colors hover:bg-accent/60 focus-visible:bg-accent/60"
            onClick={() => props.onOpen(item.id)}
            onContextMenu={(event) => onMenu(event, item.id)}
          >
            <img
              class="size-10 shrink-0 rounded-[4px] border border-line object-cover"
              src={item.thumb}
              alt=""
              draggable={false}
            />
            <span class="flex min-w-0 flex-col">
              <span class="truncate text-[14px] leading-5 tabular-nums text-foreground">{item.width}×{item.height}</span>
              <span class="truncate text-[14px] leading-5 tabular-nums text-muted-foreground">{shortDate(item.at)}</span>
            </span>
          </button>
        )}
      </For>
    </div>
  )
}

export default HistoryList
