export default function ModelSlider(props: {
  value: number
  min: number
  max: number
  step: number
  suffix?: string
  ariaLabel: string
  onChange: (next: number) => void
}) {
  return (
    <div class="flex h-8 w-[132px] shrink-0 items-center gap-1.5 rounded-md border border-line bg-surface px-2.5">
      <input
        type="range"
        class="h-8 min-w-0 flex-1 cursor-pointer accent-primary outline-none"
        min={props.min}
        max={props.max}
        step={props.step}
        value={props.value}
        aria-label={props.ariaLabel}
        onInput={(event) => props.onChange(Number(event.currentTarget.value))}
      />
      <span class="w-7 shrink-0 text-right font-mono text-[10.5px] tabular-nums text-muted-foreground">
        {props.value}
        {props.suffix ?? ''}
      </span>
    </div>
  )
}
