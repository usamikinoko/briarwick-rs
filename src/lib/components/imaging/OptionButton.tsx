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
        'flex h-7 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-[4px] border px-2 text-[14px] leading-4 font-medium outline-none transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.98]',
        'focus-visible:ring-2 focus-visible:ring-ring/30',
        props.active
          ? 'border-ring bg-accent text-foreground'
          : 'border-line bg-surface text-muted-foreground hover:border-input hover:bg-accent/60 hover:text-foreground',
        props.class
      )}
      aria-pressed={props.active ?? false}
      onClick={() => props.onClick()}
    >
      <Show when={props.icon}>
        {(icon) => <Dynamic component={icon()} class="size-[18px] shrink-0" strokeWidth={1.9} />}
      </Show>
      <span class="truncate">{props.label}</span>
    </button>
  )
}

export default OptionButton
