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
        'group flex cursor-pointer items-start gap-4 border-l-2 border-transparent px-4 py-1 transition-colors hover:bg-accent/60',
        props.entry.level === 'error' && 'border-l-destructive/50 bg-destructive/[0.04]',
        props.entry.level === 'warn' && 'border-l-warn/40',
        props.marked && 'bg-accent hover:bg-accent/80'
      )}
      role="presentation"
      onClick={props.onPick}
    >
      <span class="w-9 shrink-0 select-none pt-px text-right text-[12px] leading-5 tabular-nums text-muted-foreground/50">
        {props.entry.seq}
      </span>

      <time class="w-20 shrink-0 pt-px text-[12px] leading-5 tabular-nums text-muted-foreground">
        {formatClock(props.entry.at)}
      </time>

      <span class={cn('w-12 shrink-0 rounded-[3px] px-1.5 py-0.5 text-center text-[11px] font-semibold leading-4', tone().badge)}>
        {tone().label}
      </span>

      <Tooltip label={props.entry.scope} class="w-20 shrink-0">
        <span class="w-20 shrink-0 truncate pt-px text-[12px] leading-5 text-muted-foreground">
          {props.entry.scope}
        </span>
      </Tooltip>

      <p class={cn('min-w-0 flex-1 whitespace-pre-wrap break-words text-[13px] leading-5', tone().text)}>
        {props.entry.message}
      </p>
    </div>
  )
}
