import { For } from 'solid-js'
import type { NavItem } from '$lib/routes/nav'
import { route } from '$lib/stores/route.svelte'
import { cn } from '$lib/utils/cn'
import { SidebarNavItem } from './SidebarNavItem'

export function SidebarNav(props: { items: readonly NavItem[]; label: string; class?: string }) {
  return (
    <nav class={cn('flex flex-col gap-0.5', props.class)} aria-label={props.label}>
      <For each={props.items}>
        {(item) => (
          <SidebarNavItem
            item={item}
            active={route.active === item.id}
            onClick={() => route.go(item.id)}
          />
        )}
      </For>
    </nav>
  )
}
