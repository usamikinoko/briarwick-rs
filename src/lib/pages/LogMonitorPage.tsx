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
      <header class="flex h-10 shrink-0 items-center justify-between gap-4 border-b border-line px-4">
        <LevelFilter />
        <div class="flex shrink-0 items-center gap-3">
          <p class="text-[12px] text-muted-foreground">当天日志 · 点击复制单行，Shift 点击复制一段</p>
          <LogPruneButton />
        </div>
      </header>

      <LogStream entries={visible()} />
    </section>
  )
}
