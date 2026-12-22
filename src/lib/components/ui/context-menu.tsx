import { createEffect, createSignal, For, onCleanup } from 'solid-js'
import { Portal } from 'solid-js/web'
import { contextMenu } from '$lib/stores/context-menu.svelte'
import { cn } from '$lib/utils/cn'

const GAP = 8

export function ContextMenu() {
  let panel: HTMLDivElement | undefined
  const [position, setPosition] = createSignal({ left: 0, top: 0 })
  const [placed, setPlaced] = createSignal(false)

  createEffect(() => {
    if (!contextMenu.open) {
      setPlaced(false)
      return
    }
    if (!panel) return
    const { width, height } = panel.getBoundingClientRect()
    const x = contextMenu.x
    const y = contextMenu.y
    setPosition({
      left: x + width + GAP > window.innerWidth ? Math.max(GAP, x - width) : x,
      top: y + height + GAP > window.innerHeight ? Math.max(GAP, y - height) : y
    })
    setPlaced(true)
  })

  createEffect(() => {
    if (!contextMenu.open) return
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent && event.key === 'Escape') contextMenu.hide()
    }
    const onResize = () => contextMenu.hide()
    window.addEventListener('keydown', close)
    window.addEventListener('resize', onResize)
    onCleanup(() => {
      window.removeEventListener('keydown', close)
      window.removeEventListener('resize', onResize)
    })
  })

  return (
    <Portal>
      {contextMenu.open && (
        <>
          <div
            class="fixed inset-0 z-[68]"
            role="presentation"
            onMouseDown={() => contextMenu.hide()}
            onContextMenu={(event) => {
              event.preventDefault()
              contextMenu.hide()
            }}
          />
          <div
            ref={panel}
            class={cn(
              'bw-context-in fixed z-[69] min-w-[172px] overflow-hidden rounded-[4px] border border-line bg-popover p-1.5 text-popover-foreground shadow-floating',
              !placed() && 'invisible'
            )}
            style={{ left: `${position().left}px`, top: `${position().top}px` }}
            role="menu"
            tabindex="-1"
          >
            <For each={contextMenu.items}>
              {(item) => {
                const Icon = item.icon
                return (
                  <button
                    type="button"
                    role="menuitem"
                    disabled={item.disabled}
                    class={cn(
                      'flex h-8 w-full items-center gap-2.5 rounded-[4px] px-2.5 text-left text-[13px] leading-5 text-popover-foreground outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent',
                      item.disabled && 'pointer-events-none opacity-50'
                    )}
                    onClick={() => {
                      if (item.disabled) return
                      contextMenu.hide()
                      item.onSelect()
                    }}
                  >
                    {Icon ? (
                      <Icon class="size-[18px] shrink-0 text-muted-foreground" strokeWidth={1.9} />
                    ) : (
                      <span class="size-[18px] shrink-0" aria-hidden="true" />
                    )}
                    <span class="truncate">{item.label}</span>
                  </button>
                )
              }}
            </For>
          </div>
        </>
      )}
    </Portal>
  )
}
