export default function SettingsRange(props: {
  value: number
  min: number
  max: number
  step: number
  unit?: string
  ariaLabel: string
  onchange: (next: number) => void
}) {
  const unit = () => props.unit ?? 'px'

  return (
    <div class="flex w-full min-w-0 items-center gap-2">
      <input
        type="range"
        class="h-5 min-w-0 flex-1 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
        min={props.min}
        max={props.max}
        step={props.step}
        value={props.value}
        aria-label={props.ariaLabel}
        onInput={(event) => props.onchange(Number(event.currentTarget.value))}
      />
      <span class="w-10 shrink-0 text-right font-mono text-[14px] leading-4 tabular-nums text-muted-foreground">
        {props.value}
        {unit()}
      </span>
    </div>
  )
}
