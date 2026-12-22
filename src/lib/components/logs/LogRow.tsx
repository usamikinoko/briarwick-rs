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
        'group flex cursor-pointer items-start gap-3 border-l-2 border-transparent px-4 py-1.5 transition-colors hover:bg-accent/60',
        props.entry.level === 'error' && 'border-l-destructive/50 bg-destructive/[0.04]',
        props.entry.level === 'warn' && 'border-l-warn/40',
        props.marked && 'bg-accent hover:bg-accent/80'
      )}
      role="presentation"
      onClick={props.onPick}
    >
      <span class="w-10 shrink-0 select-none text-right text-[14px] leading-6 tabular-nums text-muted-foreground/55">
        {props.entry.seq}
      </span>

      <time class="w-20 shrink-0 text-[14px] leading-6 tabular-nums text-muted-foreground">
        {formatClock(props.entry.at)}
      </time>

      <span
        class={cn(
          'w-16 shrink-0 rounded-[3px] px-1.5 py-0.5 text-center text-[14px] font-semibold leading-5',
          tone().badge
        )}
      >
        {tone().label}
      </span>

      <Tooltip label={props.entry.scope} class="w-24 shrink-0">
        <span class="w-24 shrink-0 truncate text-[14px] leading-6 text-muted-foreground">
          {props.entry.scope}
        </span>
      </Tooltip>

      <p class={cn('min-w-0 flex-1 whitespace-pre-wrap break-words text-[15px] leading-6', tone().text)}>
        {props.entry.message}
      </p>
    </div>
  )
}
