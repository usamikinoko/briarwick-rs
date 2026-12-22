import { Show } from 'solid-js'
import type { NavItem } from '$lib/routes/nav'
import { prefetchPage } from '$lib/routes/PageHost'
import { Tooltip } from '$lib/components/ui/tooltip'
import { cn } from '$lib/utils/cn'

export function SidebarNavItem(props: {
  item: NavItem
  active: boolean
  collapsed: boolean
  onClick: () => void
}) {
  return (
    <Tooltip
      label={props.item.label}
      disabled={!props.collapsed}
      placement="right"
      class="w-full"
      persistent
    >
      <button
        type="button"
        class={cn(
          'relative flex h-8 w-full shrink-0 items-center gap-2.5 overflow-hidden rounded-[4px] text-left text-[13px] leading-5 outline-none',
          props.collapsed ? 'justify-center px-0' : 'px-2.5',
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
            return <Icon class="size-[18px] shrink-0" strokeWidth={1.9} />
          }}
        </Show>
        <Show when={!props.collapsed}>
          <span class="min-w-0 flex-1 truncate text-left">{props.item.label}</span>
        </Show>
      </button>
    </Tooltip>
  )
}
