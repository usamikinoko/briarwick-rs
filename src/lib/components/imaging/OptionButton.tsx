import { Show } from 'solid-js'
import { Dynamic } from 'solid-js/web'
import type { LucideIcon } from 'lucide-solid'
import { cn } from '$lib/utils/cn'

export function OptionButton(props: {
  label: string
  active?: boolean
  icon?: LucideIcon
  onClick: () => void
  class?: string
}) {
  return (
    <button
      type="button"
      class={cn(
        'flex h-8 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-md border px-2.5 text-[12.5px] font-medium outline-none transition-colors',
        'focus-visible:ring-2 focus-visible:ring-ring/25',
        props.active
          ? 'border-primary/50 bg-primary/[0.08] text-primary'
          : 'border-line bg-surface text-muted-foreground hover:border-line-strong hover:bg-foreground/[0.03] hover:text-foreground',
        props.class
      )}
      aria-pressed={props.active ?? false}
      onClick={() => props.onClick()}
    >
      <Show when={props.icon}>
        {(icon) => <Dynamic component={icon()} class="size-3.5 shrink-0" strokeWidth={1.9} />}
      </Show>
      <span class="truncate">{props.label}</span>
    </button>
  )
}

export default OptionButton
