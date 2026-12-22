import { Tooltip as KTooltip } from '@kobalte/core/tooltip'
import { Show, type JSX } from 'solid-js'
import { cn } from '$lib/utils/cn'

export type TooltipPlacement = 'top' | 'bottom' | 'left' | 'right'

export interface TooltipOptions {
  readonly label: string
  readonly placement?: TooltipPlacement
}

export function Tooltip(props: {
  label?: string | TooltipOptions
  placement?: TooltipPlacement
  class?: string
  persistent?: boolean
  disabled?: boolean
  children: JSX.Element
}) {
  const label = () => (typeof props.label === 'string' ? props.label : props.label?.label ?? '')
  const placement = (): TooltipPlacement =>
    props.placement ?? (typeof props.label === 'object' ? props.label?.placement : undefined) ?? 'top'
  const enabled = () => !props.disabled && label().length > 0

  return (
    <Show when={props.persistent || enabled()} fallback={props.children}>
      <KTooltip
        placement={placement()}
        gutter={4}
        openDelay={300}
        closeDelay={0}
        disabled={!enabled()}
      >
        <KTooltip.Trigger as="span" class={cn('inline-flex', props.class)}>
          {props.children}
        </KTooltip.Trigger>
        <KTooltip.Portal>
          <KTooltip.Content
            class="bw-tooltip-in z-[90] max-w-[260px] rounded-[4px] bg-tip px-2.5 py-1.5 text-[14px] leading-5 text-tip-foreground shadow-floating outline-none"
            style={{ 'transform-origin': 'var(--kb-popper-content-transform-origin)' }}
          >
            {label()}
          </KTooltip.Content>
        </KTooltip.Portal>
      </KTooltip>
    </Show>
  )
}

export function tooltipProps(label?: string | TooltipOptions): { label?: string; placement?: TooltipPlacement } {
  if (!label) return {}
  return typeof label === 'string' ? { label } : { label: label.label, placement: label.placement }
}
