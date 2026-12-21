import { NAV_ITEMS, SPECIAL_ITEMS } from '$lib/routes/nav'
import { usage } from '$lib/stores/usage.svelte'
import { cn } from '$lib/utils/cn'
import { SidebarNav } from './SidebarNav'

export function Sidebar() {
  const collapsed = () => usage.sidebarCollapsed

  return (
    <aside
      class={cn(
        'group flex h-full shrink-0 flex-col overflow-hidden rounded-[4px] border border-line bg-surface shadow-soft',
        'transition-[width] duration-200 ease-out motion-reduce:transition-none',
        collapsed() ? 'w-12' : 'w-60'
      )}
      data-state={collapsed() ? 'collapsed' : 'expanded'}
      aria-label="左侧导航"
    >
      <SidebarNav
        items={NAV_ITEMS}
        label="页面导航"
        collapsed={collapsed()}
        class="px-[7px] pt-2"
      />
      <div class="flex-1" aria-hidden="true" />
      <SidebarNav
        items={SPECIAL_ITEMS}
        label="专题导航"
        collapsed={collapsed()}
        class="border-t border-line px-[7px] py-2"
      />
    </aside>
  )
}
