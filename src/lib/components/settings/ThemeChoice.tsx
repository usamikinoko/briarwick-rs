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
      class={`relative inline-flex h-6 w-10 shrink-0 items-center rounded-[3px] outline-none ring-1 ring-inset transition-colors focus-visible:ring-2 focus-visible:ring-ring/40 ${dark() ? 'bg-primary ring-primary' : 'bg-muted ring-line'}`}
      onClick={() => theme.toggle()}
    >
      <Show
        when={dark()}
        fallback={<Moon class="absolute right-[5px] top-1/2 size-3 -translate-y-1/2 text-muted-foreground" strokeWidth={2} />}
      >
        <Sun class="absolute left-[5px] top-1/2 size-3 -translate-y-1/2 text-primary-foreground/80" strokeWidth={2} />
      </Show>
      <span
        class={`absolute left-[3px] top-1/2 size-[18px] -translate-y-1/2 rounded-[2px] shadow-sm transition-transform ${dark() ? 'translate-x-4 bg-primary-foreground' : 'translate-x-0 bg-foreground/50'}`}
      />
    </button>
  )
}
