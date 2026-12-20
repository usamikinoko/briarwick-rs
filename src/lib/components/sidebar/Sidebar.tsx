import { NAV_ITEMS, SPECIAL_ITEMS } from '$lib/routes/nav'
import { sidebar } from '$lib/stores/sidebar.svelte'
import { cn } from '$lib/utils/cn'
import { SidebarHeader } from './SidebarHeader'
import { SidebarNav } from './SidebarNav'

export function Sidebar() {
  return (
    <aside
      class={cn(
        'flex shrink-0 flex-col border-r border-line bg-surface transition-[width] duration-200 ease-out',
        sidebar.collapsed ? 'w-14' : 'w-52'
      )}
      aria-label="左侧导航"
    >
      <SidebarHeader />
      <SidebarNav items={NAV_ITEMS} label="页面导航" class="px-2 pt-2" />
      <div class="flex-1" aria-hidden="true" />
      <SidebarNav items={SPECIAL_ITEMS} label="主题导航" class="border-t border-line px-2 py-2" />
    </aside>
  )
}
