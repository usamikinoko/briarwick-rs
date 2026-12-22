import { cn } from '$lib/utils/cn'

export function Switch(props: { checked: boolean; label: string; onchange: (next: boolean) => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={props.checked}
      aria-label={props.label}
      disabled={props.disabled}
      class={cn(
        'relative inline-flex h-6 w-10 shrink-0 items-center rounded-[3px] outline-none ring-1 ring-inset transition-colors',
        'focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-50',
        props.checked ? 'bg-primary ring-primary' : 'bg-muted ring-line'
      )}
      onClick={() => props.onchange(!props.checked)}
    >
      <span
        class={cn(
          'absolute left-[3px] top-1/2 size-[18px] -translate-y-1/2 rounded-[2px] shadow-sm transition-transform',
          props.checked
            ? 'translate-x-4 bg-primary-foreground'
            : 'translate-x-0 bg-foreground/50'
        )}
      />
    </button>
  )
}
