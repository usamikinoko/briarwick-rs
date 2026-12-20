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
      aria-label={dark() ? '深色主题' : '浅色主题'}
      class="relative h-5 w-9 shrink-0 rounded-full border border-line bg-muted outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/40"
      onClick={() => theme.toggle()}
    >
      <Show
        when={dark()}
        fallback={<Moon class="absolute right-1 top-1/2 size-3 -translate-y-1/2 text-muted-foreground" strokeWidth={2} />}
      >
        <Sun class="absolute left-1 top-1/2 size-3 -translate-y-1/2 text-muted-foreground" strokeWidth={2} />
      </Show>

      <span
        class="absolute left-0.5 top-1/2 grid size-3.5 place-items-center rounded-full bg-surface text-foreground shadow-sm ring-1 ring-line transition-transform duration-200 ease-out"
        style={`transform: translate(${dark() ? 18 : 0}px, -50%)`}
      >
        <Show when={dark()} fallback={<Sun class="size-2.5" strokeWidth={2} />}>
          <Moon class="size-2.5" strokeWidth={2} />
        </Show>
      </span>
    </button>
  )
}
