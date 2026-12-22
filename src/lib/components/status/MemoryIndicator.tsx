import { MemoryStick } from 'lucide-solid'
import { Tooltip } from '$lib/components/ui/tooltip'
import { memoryMeter } from '$lib/stores/memory.svelte'
import { formatMegabytes } from '$lib/utils/format'

export function MemoryIndicator() {
  return (
    <Tooltip label="应用当前内存占用" placement="top">
      <div class="flex items-center gap-2">
        <MemoryStick class="size-[18px] text-muted-foreground" strokeWidth={1.9} />
        <span class="text-[14px] leading-4 tabular-nums">
          <span class="text-muted-foreground">Mem</span>
          <span class="ml-1 font-mono font-medium text-foreground">
            {formatMegabytes(memoryMeter.bytes)}
          </span>
          <span class="ml-1 text-muted-foreground">MB</span>
        </span>
      </div>
    </Tooltip>
  )
}
