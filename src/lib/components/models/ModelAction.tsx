import { Dynamic } from 'solid-js/web'
import type { LucideIcon } from 'lucide-solid'
import { Button } from '$lib/components/ui/button'
import { cn } from '$lib/utils/cn'

export default function ModelAction(props: {
  icon: LucideIcon
  label: string
  active?: boolean
  pressed?: boolean
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <Button
      variant="ghost"
      size="icon"
      class={cn(
        'size-8',
        props.active && 'bg-accent text-foreground hover:bg-accent/80 hover:text-foreground'
      )}
      aria-pressed={props.pressed}
      tooltip={props.label}
      disabled={props.disabled ?? false}
      onClick={() => props.onClick()}
    >
      <Dynamic component={props.icon} class="size-4" strokeWidth={1.9} />
    </Button>
  )
}
