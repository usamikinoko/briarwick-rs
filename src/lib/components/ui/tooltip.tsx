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
  children: JSX.Element
}) {
  const label = () => (typeof props.label === 'string' ? props.label : props.label?.label ?? '')
  const placement = (): TooltipPlacement =>
    props.placement ?? (typeof props.label === 'object' ? props.label?.placement : undefined) ?? 'top'

  return (
    <Show when={label()} fallback={props.children}>
      <KTooltip placement={placement()} gutter={7} openDelay={320} closeDelay={0}>
        <KTooltip.Trigger as="span" class={cn('inline-flex', props.class)}>
          {props.children}
        </KTooltip.Trigger>
        <KTooltip.Portal>
          <KTooltip.Content
            class="z-[90] max-w-[260px] rounded-lg bg-tip px-2.5 py-1.5 text-[11.5px] leading-relaxed text-tip-foreground shadow-lg outline-none"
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
