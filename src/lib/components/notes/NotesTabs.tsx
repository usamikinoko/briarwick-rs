import { X } from 'lucide-solid'
import { createEffect, createSignal, For, Show } from 'solid-js'
import type { NotesStore, NoteTab } from '$lib/stores/notes.svelte'
import { cn } from '$lib/utils/cn'

export default function NotesTabs(props: { store: NotesStore }) {
  const [dragging, setDragging] = createSignal<string | null>(null)
  const [bar, setBar] = createSignal<HTMLDivElement | null>(null)

  createEffect(() => {
    const path = props.store.activePath
    const element = bar()
    if (!path || !element) return

    const tab = element.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
    if (!tab) return

    const box = element.getBoundingClientRect()
    const spot = tab.getBoundingClientRect()
    if (spot.left < box.left) element.scrollBy({ left: spot.left - box.left - 8, behavior: 'smooth' })
    else if (spot.right > box.right) element.scrollBy({ left: spot.right - box.right + 8, behavior: 'smooth' })
  })

  function start(event: DragEvent, path: string): void {
    setDragging(path)
    event.dataTransfer?.setData('text/plain', path)
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
  }

  function over(event: DragEvent, index: number): void {
    const active = dragging()
    if (!active) return
    event.preventDefault()

    const from = props.store.tabs.findIndex((tab) => tab.path === active)
    if (from < 0 || from === index) return
    props.store.moveTab(active, index)
  }

  function end(): void {
    setDragging(null)
  }

  return (
    <div
      class="flex h-11 shrink-0 items-center gap-1 overflow-x-auto border-b border-line px-2"
      role="tablist"
      aria-label="打开的笔记"
      tabindex="-1"
      ref={(element) => setBar(element)}
      onDragOver={(event) => dragging() && event.preventDefault()}
      onDrop={(event) => event.preventDefault()}
    >
      <For each={props.store.tabs}>
        {(tab: NoteTab, index) => {
          const active = () => props.store.activePath === tab.path
          const dirty = () => tab.content !== tab.saved
          return (
            <div
              class={cn(
                'group flex h-8 shrink-0 items-center gap-1 rounded-md pl-2.5 pr-1 text-[12px] transition-colors',
                active()
                  ? 'bg-primary/[0.09] font-medium text-primary'
                  : 'text-muted-foreground hover:bg-foreground/[0.045] hover:text-foreground',
                dragging() === tab.path && 'opacity-55'
              )}
            >
              <button
                class="max-w-[180px] cursor-grab truncate text-left active:cursor-grabbing"
                role="tab"
                aria-selected={active()}
                draggable={true}
                onDragStart={(event) => start(event, tab.path)}
                onDragOver={(event) => over(event, index())}
                onDragEnd={end}
                onClick={() => props.store.activate(tab.path)}
              >
                {tab.name}
              </button>

              <Show when={dirty()}>
                <span class="size-1.5 shrink-0 rounded-full bg-primary/70" aria-label="未保存"></span>
              </Show>

              <button
                class={cn(
                  'grid size-[18px] shrink-0 place-items-center rounded-[4px] text-muted-foreground/50 opacity-0 transition-all hover:bg-foreground/[0.08] hover:text-foreground group-hover:opacity-100 focus-visible:opacity-100',
                  active() && 'opacity-100'
                )}
                aria-label={`关闭 ${tab.name}`}
                onClick={() => void props.store.close(tab.path)}
              >
                <X class="size-[12px]" strokeWidth={2} />
              </button>
            </div>
          )
        }}
      </For>
    </div>
  )
}
