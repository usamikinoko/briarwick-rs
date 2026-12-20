import { NAV_ITEMS, SPECIAL_ITEMS } from '$lib/routes/nav'
import { SidebarNav } from './SidebarNav'

export function Sidebar() {
  return (
    <aside
      class="flex w-60 shrink-0 flex-col border-r border-line bg-surface"
      aria-label="左侧导航"
    >
      <SidebarNav items={NAV_ITEMS} label="页面导航" class="px-2 pt-2" />
      <div class="flex-1" aria-hidden="true" />
      <SidebarNav items={SPECIAL_ITEMS} label="专题导航" class="border-t border-line px-2 py-2" />
    </aside>
  )
}
