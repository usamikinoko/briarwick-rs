import { PowerOff } from 'lucide-solid'

export function ModuleOffView(props: { label: string }) {
  return (
    <div class="flex min-h-0 flex-1 items-center justify-center px-6">
      <div class="flex w-full max-w-[360px] flex-col items-center gap-2 rounded-2xl border border-dashed border-line px-6 py-10 text-center">
        <PowerOff class="size-[18px] text-muted-foreground" strokeWidth={1.8} />
        <p class="text-[13px] font-medium text-foreground">{props.label}模块未开启</p>
      </div>
    </div>
  )
}
