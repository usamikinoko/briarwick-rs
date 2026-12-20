import { cn } from '$lib/utils/cn'

export default function SettingsSwitch(props: {
  checked: boolean
  label: string
  onchange: (next: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={props.checked}
      aria-label={props.label}
      class={cn(
        'relative h-[18px] w-[32px] shrink-0 rounded-full outline-none transition-colors',
        'focus-visible:ring-2 focus-visible:ring-ring/50',
        props.checked ? 'bg-primary' : 'bg-foreground/20'
      )}
      onClick={() => props.onchange(!props.checked)}
    >
      <span
        class={cn(
          'absolute top-[2px] size-[14px] rounded-full bg-white shadow-sm transition-[left] duration-150 ease-out',
          props.checked ? 'left-[16px]' : 'left-[2px]'
        )}
      ></span>
    </button>
  )
}
