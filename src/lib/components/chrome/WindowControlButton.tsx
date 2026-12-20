import type { JSX } from 'solid-js'
import { Tooltip } from '$lib/components/ui/tooltip'
import { cn } from '$lib/utils/cn'

export function WindowControlButton(props: {
  label: string
  variant?: 'default' | 'close'
  onClick: () => void
  children?: JSX.Element
}) {
  return (
    <Tooltip label={props.label} placement="bottom" class="self-stretch">
      <button
        type="button"
        class={cn('win-control h-full', props.variant === 'close' && 'win-control--close')}
        aria-label={props.label}
        onClick={props.onClick}
      >
        {props.children}
      </button>
    </Tooltip>
  )
}
