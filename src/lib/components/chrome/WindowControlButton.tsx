import type { JSX } from 'solid-js'
import { cn } from '$lib/utils/cn'

export function WindowControlButton(props: {
  label: string
  tone?: 'default' | 'danger'
  onClick: () => void
  children?: JSX.Element
}) {
  return (
    <button
      type="button"
      class={cn(
        'inline-flex h-8 w-8 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[4px] p-0 text-[13px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/40 active:scale-[0.96]',
        props.tone === 'danger'
          ? 'text-muted-foreground hover:bg-destructive hover:text-destructive-foreground focus-visible:ring-destructive/40'
          : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
      )}
      aria-label={props.label}
      onClick={props.onClick}
    >
      {props.children}
    </button>
  )
}
