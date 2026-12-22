import type { PastebinEntry } from '@ipc/contract'
import { Pin, Search, X } from 'lucide-solid'
import { For, Show } from 'solid-js'
import { cn } from '$lib/utils/cn'
import { formatRelative } from './format'
import { KIND_META } from './kind'

export default function PastebinList(props: {
  entries: readonly PastebinEntry[]
  activeId?: string | null
  query: string
  creating?: boolean
  onQuery: (value: string) => void
  onSelect: (id: string) => void
  onMenu: (entry: PastebinEntry, event: MouseEvent) => void
}) {
  const activeId = () => props.activeId ?? null

  return (
    <aside class="flex w-[280px] shrink-0 flex-col border-r border-line bg-surface" aria-label="贴文列表">
      <div class="border-b border-line p-2">
        <div class="relative">
          <Search
            class="pointer-events-none absolute left-2.5 top-1/2 size-[18px] -translate-y-1/2 text-muted-foreground/70"
            strokeWidth={1.9}
          />
          <input
            class="h-8 w-full rounded-[4px] border border-line bg-surface pl-8 pr-8 text-[13px] leading-5 text-foreground outline-none transition placeholder:text-muted-foreground/70 focus:border-line-strong focus:ring-2 focus:ring-ring/25"
            placeholder="搜索标题或内容"
            value={props.query}
            aria-label="搜索贴文"
            spellcheck="false"
            autocomplete="off"
            onInput={(event) => props.onQuery(event.currentTarget.value)}
          />
          <Show when={props.query}>
            <button
              type="button"
              class="absolute right-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-[4px] text-muted-foreground/70 transition-colors hover:bg-accent/60 hover:text-foreground"
              aria-label="清空搜索"
              onClick={() => props.onQuery('')}
            >
              <X class="size-[18px]" strokeWidth={2.2} />
            </button>
          </Show>
        </div>
      </div>

      <div class="min-h-0 flex-1 overflow-y-auto p-2" role="listbox" aria-label="贴文">
        <Show when={props.creating}>
          <div class="mb-1 rounded-[4px] border border-dashed border-line-strong/50 bg-muted/40 px-2.5 py-2">
            <p class="truncate text-[13px] font-medium leading-5 text-foreground">新贴文</p>
            <p class="mt-0.5 text-[12px] leading-4 text-muted-foreground">尚未保存</p>
          </div>
        </Show>

        <For each={props.entries}>
          {(entry) => (
            <button
              type="button"
              class={cn(
                'group mb-1 flex w-full flex-col gap-1 rounded-[4px] px-2.5 py-2 text-left outline-none transition-colors',
                entry.id === activeId() ? 'bg-accent' : 'hover:bg-accent/60'
              )}
              role="option"
              aria-selected={entry.id === activeId()}
              onClick={() => props.onSelect(entry.id)}
              onContextMenu={(event) => props.onMenu(entry, event)}
            >
              <span class="flex w-full items-center gap-2">
                <span class="min-w-0 flex-1 truncate text-[13px] font-medium leading-5 text-foreground">
                  {entry.title}
                </span>
                <Show when={entry.pinned}>
                  <Pin class="size-4 shrink-0 text-foreground/70" strokeWidth={2} />
                </Show>
              </span>

              <span class="flex w-full items-center gap-2">
                <span
                  class={cn(
                    'rounded-[3px] border px-1.5 py-px text-[12px] leading-4',
                    KIND_META[entry.kind].badge
                  )}
                >
                  {KIND_META[entry.kind].label}
                </span>
                <span class="truncate text-[12px] leading-4 text-muted-foreground">
                  {formatRelative(entry.updatedAt)}
                </span>
              </span>
            </button>
          )}
        </For>

        <Show when={props.entries.length === 0}>
          <p class="px-2 py-8 text-center text-[13px] leading-relaxed text-muted-foreground">
            {props.query ? '没有匹配的贴文' : '还没有贴文，点右上角「新建」'}
          </p>
        </Show>
      </div>
    </aside>
  )
}
