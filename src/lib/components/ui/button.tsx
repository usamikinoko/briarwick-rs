import { Tooltip as KTooltip } from '@kobalte/core/tooltip'
import { splitProps, Show, type JSX } from 'solid-js'
import { tv, type VariantProps } from 'tailwind-variants'
import { cn } from '$lib/utils/cn'
import type { TooltipOptions, TooltipPlacement } from './tooltip'

export const buttonVariants = tv({
  base: [
    'inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap rounded-[4px] outline-none',
    'gap-2 text-[14px] font-medium leading-5 transition-[background-color,color,border-color,transform,opacity] duration-150 ease-out active:scale-[0.96]',
    'focus-visible:ring-2 focus-visible:ring-ring/40',
    'disabled:pointer-events-none disabled:opacity-50',
    '[&_svg]:pointer-events-none [&_svg]:shrink-0'
  ],
  variants: {
    variant: {
      ghost: [
        'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
        'data-[expanded]:bg-accent data-[expanded]:text-accent-foreground'
      ],
      outline:
        'border border-input bg-surface text-foreground hover:bg-accent hover:text-accent-foreground',
      solid: 'bg-primary text-primary-foreground hover:bg-primary/85',
      default: 'bg-primary text-primary-foreground hover:bg-primary/85',
      destructive: 'bg-destructive text-destructive-foreground hover:bg-destructive/90',
      secondary: 'bg-muted text-foreground hover:bg-accent'
    },
    size: {
      sm: 'h-7 px-2.5',
      md: 'h-8 px-3',
      lg: 'h-8 px-3.5',
      icon: 'size-7 p-0'
    }
  },
  defaultVariants: {
    variant: 'ghost',
    size: 'sm'
  }
})

export type ButtonVariant = VariantProps<typeof buttonVariants>['variant']
export type ButtonSize = VariantProps<typeof buttonVariants>['size']

export type ButtonProps = JSX.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  size?: ButtonSize
  tooltip?: string | TooltipOptions
}

export function Button(props: ButtonProps) {
  const [local, others] = splitProps(props, ['class', 'variant', 'size', 'type', 'tooltip', 'children'])
  const label = () =>
    (others as Record<string, unknown>)['aria-label'] ??
    (typeof local.tooltip === 'string' ? local.tooltip : local.tooltip?.label)
  const placement = (): TooltipPlacement =>
    (typeof local.tooltip === 'object' ? local.tooltip?.placement : undefined) ?? 'top'
  const classes = () => cn(buttonVariants({ variant: local.variant, size: local.size }), local.class)

  return (
    <Show when={typeof local.tooltip === 'string' ? local.tooltip : local.tooltip?.label} fallback={
      <button type={local.type ?? 'button'} class={classes()} {...others} aria-label={label() as string | undefined}>
        {local.children}
      </button>
    }>
      <KTooltip placement={placement()} gutter={4} openDelay={300} closeDelay={0}>
        <KTooltip.Trigger
          as="button"
          type={local.type ?? 'button'}
          class={classes()}
          {...(others as any)}
          aria-label={label() as string | undefined}
        >
          {local.children}
        </KTooltip.Trigger>
        <KTooltip.Portal>
          <KTooltip.Content
            class="bw-tooltip-in z-[90] max-w-[260px] rounded-[4px] bg-tip px-2.5 py-1.5 text-[14px] leading-5 text-tip-foreground shadow-floating outline-none"
            style={{ 'transform-origin': 'var(--kb-popper-content-transform-origin)' }}
          >
            {typeof local.tooltip === 'string' ? local.tooltip : local.tooltip?.label}
          </KTooltip.Content>
        </KTooltip.Portal>
      </KTooltip>
    </Show>
  )
}
