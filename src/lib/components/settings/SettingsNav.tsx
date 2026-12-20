import { For } from 'solid-js'
import { Dynamic } from 'solid-js/web'
import { SETTINGS_SECTIONS } from '$lib/components/settings/sections'
import { preference, rememberUsage } from '$lib/stores/usage.svelte'
import { cn } from '$lib/utils/cn'

export default function SettingsNav() {
  const active = () => preference.settingsSection

  return (
    <aside class="flex w-[232px] shrink-0 flex-col border-r border-line" aria-label="设置分区">
      <nav class="flex flex-col gap-0.5 p-2">
        <For each={SETTINGS_SECTIONS}>
          {(section) => (
            <button
              type="button"
              class={cn(
                'flex h-8 w-full items-center gap-2.5 rounded-md px-2.5 text-[12.5px] outline-none transition-colors',
                'focus-visible:ring-2 focus-visible:ring-ring/50',
                active() === section.id
                  ? 'bg-primary/10 font-medium text-primary'
                  : 'text-muted-foreground hover:bg-foreground/[0.05] hover:text-foreground'
              )}
              aria-current={active() === section.id ? 'true' : undefined}
              onClick={() => rememberUsage({ settingsSection: section.id })}
            >
              <Dynamic component={section.icon} class="size-[15px] shrink-0" strokeWidth={1.9} />
              <span class="truncate">{section.label}</span>
            </button>
          )}
        </For>
      </nav>
    </aside>
  )
}
