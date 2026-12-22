import { createEffect, onCleanup } from 'solid-js'
import LevelFilter from '$lib/components/logs/LevelFilter'
import LogPruneButton from '$lib/components/logs/LogPruneButton'
import LogStream from '$lib/components/logs/LogStream'
import { bindLogFeed, logFeed } from '$lib/stores/log-feed.svelte'
import { route } from '$lib/stores/route.svelte'

export default function LogMonitorPage() {
  createEffect(() => {
    if (route.active !== 'logs') return
    const release = bindLogFeed()
    onCleanup(release)
  })

  const visible = () => logFeed.visible

  return (
    <section class="flex min-h-0 flex-1 flex-col bg-surface" aria-label="日志监控">
      <header class="flex h-11 shrink-0 items-center justify-between gap-4 border-b border-line px-4">
        <div class="flex min-w-0 items-center gap-5">
          <h1 class="shrink-0 text-base font-semibold leading-6 text-foreground">日志监控</h1>
          <LevelFilter />
        </div>
        <div class="flex shrink-0 items-center gap-3">
          <span class="text-[14px] tabular-nums leading-5 text-muted-foreground">
            {visible().length} 条
          </span>
          <LogPruneButton />
        </div>
      </header>

      <LogStream entries={visible()} />
    </section>
  )
}
