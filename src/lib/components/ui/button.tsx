import { Tooltip as KTooltip } from '@kobalte/core/tooltip'
import { splitProps, Show, type JSX } from 'solid-js'
import { tv, type VariantProps } from 'tailwind-variants'
import { cn } from '$lib/utils/cn'
import type { TooltipOptions, TooltipPlacement } from './tooltip'

export const buttonVariants = tv({
  base: [
    'inline-flex select-none items-center justify-center whitespace-nowrap rounded-lg outline-none',
    'text-[12.5px] font-medium transition-all duration-150 active:scale-[0.98]',
    'focus-visible:ring-2 focus-visible:ring-ring/50',
    'disabled:pointer-events-none disabled:opacity-45',
    '[&_svg]:pointer-events-none [&_svg]:shrink-0'
  ],
  variants: {
    variant: {
      ghost: [
        'text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground',
        'data-[expanded]:bg-foreground/[0.06] data-[expanded]:text-foreground'
      ],
      outline:
        'border border-line bg-surface text-foreground shadow-sm hover:border-line-strong hover:bg-foreground/[0.035]',
      solid: 'bg-primary text-primary-foreground shadow-sm hover:bg-primary/90',
      default: 'bg-primary text-primary-foreground shadow-sm hover:bg-primary/90',
      destructive: 'bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90',
      secondary: 'bg-muted text-foreground hover:bg-accent'
    },
    size: {
      sm: 'h-7 gap-1 px-2',
      md: 'h-8 gap-1.5 px-3',
      lg: 'h-9 gap-2 px-4',
      icon: 'size-7'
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
      <KTooltip placement={placement()} gutter={7} openDelay={320} closeDelay={0}>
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
            class="z-[90] max-w-[260px] rounded-lg bg-tip px-2.5 py-1.5 text-[11.5px] leading-relaxed text-tip-foreground shadow-lg outline-none"
            style={{ 'transform-origin': 'var(--kb-popper-content-transform-origin)' }}
          >
            {typeof local.tooltip === 'string' ? local.tooltip : local.tooltip?.label}
          </KTooltip.Content>
        </KTooltip.Portal>
      </KTooltip>
    </Show>
  )
}
