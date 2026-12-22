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
        'group grid cursor-pointer grid-cols-[40px_84px_72px_104px_minmax(0,1fr)] items-start gap-3.5 border-l-2 border-transparent px-4 py-2 transition-colors hover:bg-accent/60',
        props.entry.level === 'error' && 'border-l-destructive/50 bg-destructive/[0.04]',
        props.entry.level === 'warn' && 'border-l-warn/40',
        props.marked && 'bg-accent hover:bg-accent/80'
      )}
      role="presentation"
      onClick={props.onPick}
    >
      <span class="shrink-0 select-none text-right text-[13px] leading-5 tabular-nums text-muted-foreground/55">
        {props.entry.seq}
      </span>

      <time class="shrink-0 text-[13px] leading-5 tabular-nums text-muted-foreground">
        {formatClock(props.entry.at)}
      </time>

      <span
        class={cn(
          'w-[72px] shrink-0 rounded-[3px] px-2 py-0.5 text-center text-[13px] font-semibold leading-4',
          tone().badge
        )}
      >
        {tone().label}
      </span>

      <Tooltip label={props.entry.scope} class="w-full min-w-0">
        <span class="block min-w-0 truncate text-[13px] leading-5 text-muted-foreground">
          {props.entry.scope}
        </span>
      </Tooltip>

      <p class={cn('min-w-0 whitespace-pre-wrap break-words text-[13px] leading-5', tone().text)}>
        {props.entry.message}
      </p>
    </div>
  )
}
