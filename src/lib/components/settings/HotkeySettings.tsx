import { For } from 'solid-js'
import { Button } from '$lib/components/ui/button'
import { HOTKEY_GROUPS, NOTE_HOTKEYS, resetHotkeys } from '$lib/components/notes/hotkeys'
import { cn } from '$lib/utils/cn'
import HotkeyField from './HotkeyField'
import SettingsGroup from './SettingsGroup'

const groups = HOTKEY_GROUPS.map((group, index) => ({
  group,
  first: index === 0,
  items: NOTE_HOTKEYS.filter((item) => item.group === group)
}))

export default function HotkeySettings() {
  return (
    <SettingsGroup title="语法快捷键">
      <div class="flex flex-col px-4 py-3">
        <For each={groups}>
          {(entry) => (
            <>
              <p
                class={cn(
                  'mb-2 text-[14px] font-medium leading-5 tracking-wide text-muted-foreground/70',
                  !entry.first && 'mt-3'
                )}
              >
                {entry.group}
              </p>
              <For each={entry.items}>
                {(item) => (
                  <div class="flex min-w-0 items-center justify-between gap-3 py-1.5">
                    <span class="truncate text-[14px] leading-5 text-muted-foreground">{item.label}</span>
                    <HotkeyField id={item.id} label={item.label} />
                  </div>
                )}
              </For>
            </>
          )}
        </For>
      </div>

      <footer class="flex items-center justify-end border-t border-line px-4 py-2.5">
        <Button
          variant="ghost"
          size="sm"
          tooltip="点取值框再按组合键录制，退格清空；这里把全部键位恢复为默认。"
          onClick={resetHotkeys}
        >
          恢复默认
        </Button>
      </footer>
    </SettingsGroup>
  )
}
