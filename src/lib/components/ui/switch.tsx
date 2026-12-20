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
        'relative h-[20px] w-[36px] shrink-0 rounded-full outline-none transition-colors duration-200',
        'focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-45',
        props.checked ? 'bg-primary' : 'bg-foreground/20'
      )}
      onClick={() => props.onchange(!props.checked)}
    >
      <span
        class={cn(
          'absolute top-[2px] size-4 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.25)] transition-[left] duration-200 ease-out',
          props.checked ? 'left-[18px]' : 'left-[2px]'
        )}
      />
    </button>
  )
}
