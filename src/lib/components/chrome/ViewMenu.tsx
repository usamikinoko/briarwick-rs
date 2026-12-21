import { Moon, PanelLeftClose, PanelsTopLeft, Sun } from 'lucide-solid'
import { Show } from 'solid-js'
import { DropdownMenu } from '$lib/components/ui/dropdown-menu'
import { route } from '$lib/stores/route.svelte'
import { theme } from '$lib/stores/theme.svelte'
import { rememberUsage, setSidebarCollapsed, usage } from '$lib/stores/usage.svelte'

export function ViewMenu() {
  function openAppearance(): void {
    rememberUsage({ settingsSection: 'appearance' })
    route.go('settings')
  }

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        aria-label="视图"
        class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] p-0 text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring/40 data-[expanded]:bg-accent data-[expanded]:text-accent-foreground"
      >
        <PanelsTopLeft class="size-4" strokeWidth={1.9} />
      </DropdownMenu.Trigger>
      <DropdownMenu.Content align="start" class="w-48">
        <DropdownMenu.Item class="gap-3" closeOnSelect={false} onSelect={() => theme.toggle()}>
          <span class="min-w-0 flex-1 truncate text-left">主题切换</span>
          <Show
            when={theme.mode === 'dark'}
            fallback={<Sun class="size-4 shrink-0 text-muted-foreground" strokeWidth={1.9} />}
          >
            <Moon class="size-4 shrink-0 text-muted-foreground" strokeWidth={1.9} />
          </Show>
        </DropdownMenu.Item>

        <DropdownMenu.CheckboxItem
          class="gap-3"
          closeOnSelect={false}
          checked={usage.sidebarCollapsed}
          checkedIcon={PanelLeftClose}
          onCheckedChange={(collapsed) => setSidebarCollapsed(collapsed)}
        >
          导航栏折叠
        </DropdownMenu.CheckboxItem>

        <DropdownMenu.Separator />

        <DropdownMenu.Item class="gap-3" onSelect={openAppearance}>
          <span class="min-w-0 flex-1 truncate text-left">外观设置</span>
        </DropdownMenu.Item>
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  )
}
