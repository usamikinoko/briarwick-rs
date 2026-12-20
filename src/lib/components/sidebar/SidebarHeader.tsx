import { PanelLeftClose, PanelLeftOpen } from 'lucide-solid'
import { AppLogo } from '$lib/components/brand/AppLogo'
import { Button } from '$lib/components/ui/button'
import { appConfig } from '$lib/stores/app-config.svelte'
import { sidebar } from '$lib/stores/sidebar.svelte'
import { cn } from '$lib/utils/cn'

export function SidebarHeader() {
  return (
    <div
      class={cn(
        'flex h-11 shrink-0 items-center border-b border-line',
        sidebar.collapsed ? 'justify-center px-2' : 'gap-2 px-3'
      )}
    >
      {!sidebar.collapsed && (
        <>
          <AppLogo class="size-6" />
          <div class="min-w-0 flex-1">
            <p class="truncate text-sm font-semibold leading-tight text-foreground">{appConfig.name}</p>
            <p class="mt-1 truncate font-mono text-[11px] leading-none tracking-tight text-muted-foreground">
              v{appConfig.version}
            </p>
          </div>
        </>
      )}
      <Button
        size="icon"
        class="shrink-0 text-muted-foreground"
        aria-label={sidebar.collapsed ? '展开侧边栏' : '收起侧边栏'}
        aria-expanded={!sidebar.collapsed}
        tooltip={sidebar.collapsed ? '展开侧边栏' : '收起侧边栏'}
        onClick={() => sidebar.toggle()}
      >
        {sidebar.collapsed ? (
          <PanelLeftOpen class="size-4" strokeWidth={1.9} />
        ) : (
          <PanelLeftClose class="size-4" strokeWidth={1.9} />
        )}
      </Button>
    </div>
  )
}
