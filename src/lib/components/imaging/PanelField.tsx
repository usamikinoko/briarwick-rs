import { cn } from '$lib/utils/cn'

export function PanelField(props: {
  label: string
  value: number
  onchange: (next: string) => void
  suffix?: string
}) {
  return (
    <div class="flex items-center gap-2">
      <span class="w-8 shrink-0 whitespace-nowrap text-[12px] leading-4 text-muted-foreground">{props.label}</span>
      <div
        class={cn(
          'flex h-7 w-full min-w-0 items-center overflow-hidden rounded-[4px] border border-line bg-surface pr-1',
          'transition-colors focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/15'
        )}
      >
        <input
          class={cn(
            'h-full w-full min-w-0 bg-transparent px-2 font-mono text-[12px] leading-4 text-foreground outline-none',
            'text-ellipsis placeholder:font-sans placeholder:text-muted-foreground',
            'text-right',
            '[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none'
          )}
          type="number"
          value={props.value}
          spellcheck="false"
          autocomplete="off"
          aria-label={props.label}
          onChange={(event) => props.onchange(event.currentTarget.value)}
        />
        {props.suffix ? <span class="shrink-0 pr-1 text-[12px] leading-4 text-muted-foreground">{props.suffix}</span> : null}
      </div>
    </div>
  )
}

export default PanelField
