import { MemoryStick } from 'lucide-solid'
import { Tooltip } from '$lib/components/ui/tooltip'
import { memoryMeter } from '$lib/stores/memory.svelte'
import { formatMegabytes } from '$lib/utils/format'

export function MemoryIndicator() {
  return (
    <Tooltip label="应用当前内存占用" placement="top">
      <div class="flex items-center gap-1.5">
        <MemoryStick class="size-[13px] text-muted-foreground/80" strokeWidth={1.9} />
        <span class="text-[11.5px] leading-none">
          <span class="text-muted-foreground">Mem</span>
          <span class="ml-1 font-mono font-medium tabular-nums text-foreground/85">
            {formatMegabytes(memoryMeter.bytes)}
          </span>
          <span class="ml-0.5 text-muted-foreground">MB</span>
        </span>
      </div>
    </Tooltip>
  )
}
