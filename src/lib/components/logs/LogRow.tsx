import type { LogEntry } from '@ipc/contract'
import { createMemo } from 'solid-js'
import { cn } from '$lib/utils/cn'
import { Tooltip } from '$lib/components/ui/tooltip'
import { formatClock } from '$lib/utils/clock'
import { LEVEL_TONES } from './level-tone'

export default function LogRow(props: {
  entry: LogEntry
  marked?: boolean
  onPick: (event: MouseEvent) => void
}) {
  const tone = createMemo(() => LEVEL_TONES[props.entry.level])

  return (
    <div
      class={cn(
        'group flex cursor-pointer items-start gap-3 border-l-2 border-transparent px-3 py-[3px] transition-colors hover:bg-foreground/[0.035]',
        props.entry.level === 'error' && 'border-l-destructive/50 bg-destructive/[0.04]',
        props.entry.level === 'warn' && 'border-l-warn/40',
        props.marked && 'bg-primary/[0.09] hover:bg-primary/[0.12]'
      )}
      role="presentation"
      onClick={props.onPick}
    >
      <span class="w-9 shrink-0 select-none pt-px text-right text-[11px] tabular-nums text-muted-foreground/45">
        {props.entry.seq}
      </span>

      <time class="w-[74px] shrink-0 pt-px text-[11px] tabular-nums text-muted-foreground">
        {formatClock(props.entry.at)}
      </time>

      <span class={cn('w-[46px] shrink-0 rounded-[3px] px-1 py-px text-center text-[10px] font-semibold leading-[15px]', tone().badge)}>
        {tone().label}
      </span>

      <Tooltip label={props.entry.scope} class="w-[86px] shrink-0">
        <span class="w-[86px] shrink-0 truncate pt-px text-[11px] text-muted-foreground">
          {props.entry.scope}
        </span>
      </Tooltip>

      <p class={cn('min-w-0 flex-1 whitespace-pre-wrap break-words text-[11.5px] leading-[1.55]', tone().text)}>
        {props.entry.message}
      </p>
    </div>
  )
}
