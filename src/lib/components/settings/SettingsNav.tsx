import { For } from 'solid-js'
import { Dynamic } from 'solid-js/web'
import { SETTINGS_SECTIONS } from '$lib/components/settings/sections'
import { preference, rememberUsage } from '$lib/stores/usage.svelte'
import { cn } from '$lib/utils/cn'

export default function SettingsNav() {
  const active = () => preference.settingsSection

  return (
    <aside class="flex w-[280px] shrink-0 flex-col" aria-label="设置分类">
      <nav class="flex flex-col gap-1.5">
        <For each={SETTINGS_SECTIONS}>
          {(section) => (
            <button
              type="button"
              class={cn(
                'flex h-8 w-full items-center gap-2.5 rounded-[4px] px-3 text-left text-[13px] leading-5 outline-none transition-colors',
                'focus-visible:ring-2 focus-visible:ring-ring/30',
                active() === section.id
                  ? 'bg-accent font-medium text-foreground'
                  : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground'
              )}
              aria-current={active() === section.id ? 'true' : undefined}
              onClick={() => rememberUsage({ settingsSection: section.id })}
            >
              <Dynamic component={section.icon} class="size-[18px] shrink-0" strokeWidth={1.9} />
              <span class="truncate">{section.label}</span>
            </button>
          )}
        </For>
      </nav>
    </aside>
  )
}
