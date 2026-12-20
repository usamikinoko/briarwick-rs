import { onCleanup, onMount } from 'solid-js'
import LevelFilter from '$lib/components/logs/LevelFilter'
import LogPruneButton from '$lib/components/logs/LogPruneButton'
import LogStream from '$lib/components/logs/LogStream'
import { bindLogFeed, logFeed } from '$lib/stores/log-feed.svelte'

export default function LogMonitorPage() {
  onMount(() => {
    const release = bindLogFeed()
    onCleanup(release)
  })

  const visible = () => logFeed.visible

  return (
    <section class="flex min-h-0 flex-1 flex-col bg-surface" aria-label="日志监控">
      <header class="flex h-11 shrink-0 items-center justify-between gap-4 border-b border-line px-3">
        <LevelFilter />
        <div class="flex shrink-0 items-center gap-3">
          <p class="text-[11px] text-muted-foreground/70">当天日志 · 点击复制单行，Shift 点击复制一段</p>
          <LogPruneButton />
        </div>
      </header>

      <LogStream entries={visible()} />
    </section>
  )
}
