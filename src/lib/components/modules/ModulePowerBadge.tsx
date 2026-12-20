import type { PowerModuleId } from '@ipc/contract'
import { modules } from '$lib/stores/modules.svelte'
import { cn } from '$lib/utils/cn'

export function ModulePowerBadge(props: { id: PowerModuleId }) {
  const running = () => modules.running(props.id)
  return (
    <span
      class="inline-flex h-[18px] shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-2 text-[11px] leading-none text-muted-foreground"
      role="status"
      aria-live="polite"
    >
      <span
        class={cn(
          'size-1.5 rounded-full ring-2',
          running() ? 'animate-pulse bg-emerald-500 ring-emerald-500/25' : 'bg-destructive ring-destructive/15'
        )}
      />
      {running() ? '活跃' : '未开启'}
    </span>
  )
}
