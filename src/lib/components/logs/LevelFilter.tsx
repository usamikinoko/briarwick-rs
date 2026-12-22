import { For } from 'solid-js'
import { cn } from '$lib/utils/cn'
import { logFeed, toggleLevel } from '$lib/stores/log-feed.svelte'
import { LOG_LEVELS, LEVEL_TONES } from './level-tone'

export default function LevelFilter() {
  return (
    <div class="flex items-center gap-5" role="group" aria-label="日志等级筛选">
      <For each={LOG_LEVELS}>
        {(level) => {
          const tone = LEVEL_TONES[level]
          const checked = () => logFeed.activeLevels.has(level)
          return (
            <label class="flex cursor-pointer select-none items-center gap-2.5">
              <input
                type="checkbox"
                class="size-[16px] cursor-pointer rounded-[3px] accent-primary"
                checked={checked()}
                onChange={() => toggleLevel(level)}
              />
              <span
                class={cn(
                  'text-[14px] tracking-wide transition-colors',
                  checked() ? cn(tone.text, 'font-semibold') : 'font-medium text-muted-foreground'
                )}
              >
                {tone.label}
              </span>
            </label>
          )
        }}
      </For>
    </div>
  )
}
