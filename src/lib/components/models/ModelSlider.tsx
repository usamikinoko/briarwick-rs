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
    <div class="flex h-7 w-28 shrink-0 items-center gap-2 rounded-[4px] border border-line bg-surface px-2">
      <input
        type="range"
        class="h-5 min-w-0 flex-1 cursor-pointer outline-none"
        min={props.min}
        max={props.max}
        step={props.step}
        value={props.value}
        aria-label={props.ariaLabel}
        onInput={(event) => props.onChange(Number(event.currentTarget.value))}
      />
      <span class="w-8 shrink-0 text-right font-mono text-[12px] tabular-nums text-muted-foreground">
        {props.value}
        {props.suffix ?? ''}
      </span>
    </div>
  )
}
