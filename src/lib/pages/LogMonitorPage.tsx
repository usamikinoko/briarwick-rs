import { ScrollText } from 'lucide-solid'
import { createEffect, onCleanup } from 'solid-js'
import LevelFilter from '$lib/components/logs/LevelFilter'
import LogPruneButton from '$lib/components/logs/LogPruneButton'
import LogStream from '$lib/components/logs/LogStream'
import { PageHeader } from '$lib/components/ui/page-header'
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
      <PageHeader icon={ScrollText} title="日志监控" meta={<LevelFilter />}>
        <span class="text-[13px] tabular-nums leading-5 text-muted-foreground">
          {visible().length} 条
        </span>
        <LogPruneButton />
      </PageHeader>

      <LogStream entries={visible()} />
    </section>
  )
}
