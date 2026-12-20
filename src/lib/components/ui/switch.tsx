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
        'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border outline-none transition-colors',
        'focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-50',
        props.checked ? 'border-primary bg-primary' : 'border-line bg-muted'
      )}
      onClick={() => props.onchange(!props.checked)}
    >
      <span
        class={cn(
          'inline-block size-3.5 rounded-full bg-surface shadow-sm transition-transform',
          props.checked ? 'translate-x-[18px]' : 'translate-x-[2px]'
        )}
      />
    </button>
  )
}
