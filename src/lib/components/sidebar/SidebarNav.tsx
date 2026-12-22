import { For } from 'solid-js'
import type { NavItem } from '$lib/routes/nav'
import { route } from '$lib/stores/route.svelte'
import { cn } from '$lib/utils/cn'
import { SidebarNavItem } from './SidebarNavItem'

export function SidebarNav(props: {
  items: readonly NavItem[]
  label: string
  class?: string
  collapsed?: boolean
}) {
  return (
    <nav class={cn('flex flex-col gap-1.5', props.class)} aria-label={props.label}>
      <For each={props.items}>
        {(item) => (
          <SidebarNavItem
            item={item}
            active={route.active === item.id}
            collapsed={props.collapsed ?? false}
            onClick={() => route.go(item.id)}
          />
        )}
      </For>
    </nav>
  )
}
