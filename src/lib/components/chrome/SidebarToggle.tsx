import { PanelLeftClose, PanelLeftOpen } from 'lucide-solid'
import { Show } from 'solid-js'
import { Tooltip } from '$lib/components/ui/tooltip'
import { toggleSidebar, usage } from '$lib/stores/usage.svelte'

export function SidebarToggle() {
  const collapsed = () => usage.sidebarCollapsed
  const label = () => (collapsed() ? '展开导航栏' : '折叠导航栏')

  return (
    <Tooltip label={label()} placement="bottom">
      <button
        type="button"
        aria-label={label()}
        aria-pressed={collapsed()}
        class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] p-0 text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring/40"
        onClick={() => toggleSidebar()}
      >
        <Show when={collapsed()} fallback={<PanelLeftClose class="size-4" strokeWidth={1.9} />}>
          <PanelLeftOpen class="size-4" strokeWidth={1.9} />
        </Show>
      </button>
    </Tooltip>
  )
}
