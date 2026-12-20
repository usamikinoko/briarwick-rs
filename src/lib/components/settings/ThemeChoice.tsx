import { Moon, Sun } from 'lucide-solid'
import { Show } from 'solid-js'
import { theme } from '$lib/stores/theme.svelte'

export default function ThemeChoice() {
  const dark = () => theme.mode === 'dark'

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark()}
      aria-label={dark() ? '暗色主题' : '亮色主题'}
      class="relative h-[24px] w-12 shrink-0 rounded-full border border-line bg-foreground/[0.06] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/40"
      onClick={() => theme.toggle()}
    >
      <Show
        when={dark()}
        fallback={
          <Moon
            class="absolute right-[6px] top-1/2 size-[11px] -translate-y-1/2 text-muted-foreground/60"
            strokeWidth={2}
          />
        }
      >
        <Sun
          class="absolute left-[6px] top-1/2 size-[11px] -translate-y-1/2 text-muted-foreground/60"
          strokeWidth={2}
        />
      </Show>

      <span
        class="absolute left-[2px] top-1/2 grid size-[20px] place-items-center rounded-full bg-surface text-foreground shadow-sm ring-1 ring-line/60 transition-transform duration-200 ease-out"
        style={`transform: translate(${dark() ? 24 : 0}px, -50%)`}
      >
        <Show
          when={dark()}
          fallback={<Sun class="size-[11px]" strokeWidth={2} />}
        >
          <Moon class="size-[11px]" strokeWidth={2} />
        </Show>
      </span>
    </button>
  )
}
