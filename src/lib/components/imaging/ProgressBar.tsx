export function ProgressBar(props: { value?: number; label?: string }) {
  const percent = () => Math.round(Math.min(1, Math.max(0, props.value ?? 0)) * 100)

  return (
    <div class="flex w-[184px] flex-col gap-1.5">
      <div class="flex items-center justify-between gap-3 text-[11px] tabular-nums text-muted-foreground">
        <span class="truncate">{props.label ?? '正在处理'}</span>
        <span class="shrink-0">{percent()}%</span>
      </div>
      <div class="h-1 overflow-hidden rounded-full bg-foreground/10">
        <div
          class="h-full rounded-full bg-primary transition-[width] duration-150 ease-out"
          style={{ width: `${percent()}%` }}
        />
      </div>
    </div>
  )
}

export default ProgressBar
