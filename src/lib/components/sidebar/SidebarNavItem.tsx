import { Show } from 'solid-js'
import type { NavItem } from '$lib/routes/nav'
import { prefetchPage } from '$lib/routes/PageHost'
import { cn } from '$lib/utils/cn'

export function SidebarNavItem(props: { item: NavItem; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      class={cn(
        'relative flex h-8 w-full items-center gap-2 rounded-[4px] px-3 text-[13px] outline-none',
        'transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.98]',
        'focus-visible:ring-2 focus-visible:ring-ring/40',
        props.active
          ? 'bg-accent font-medium text-foreground'
          : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground'
      )}
      aria-label={props.item.label}
      aria-current={props.active ? 'page' : undefined}
      onPointerEnter={() => prefetchPage(props.item.id)}
      onFocus={() => prefetchPage(props.item.id)}
      onClick={() => props.onClick()}
    >
      <Show when={props.item.icon}>
        {(icon) => {
          const Icon = icon()
          return <Icon class="size-4 shrink-0" strokeWidth={1.9} />
        }}
      </Show>
      <span class="min-w-0 flex-1 truncate text-left">{props.item.label}</span>
    </button>
  )
}
