import { Music } from 'lucide-solid'
import { createEffect, Show } from 'solid-js'
import MusicPlayer from '$lib/components/music/MusicPlayer'
import MusicTopBar from '$lib/components/music/MusicTopBar'
import MusicTree from '$lib/components/music/MusicTree'
import { Button } from '$lib/components/ui/button'
import { appConfig } from '$lib/stores/app-config.svelte'
import { music } from '$lib/stores/music.svelte'
import { route } from '$lib/stores/route.svelte'

export default function MusicPage() {
  let requested: string | null = null
  createEffect(() => {
    const root = appConfig.musicRoot
    if (root === requested) return
    requested = root
    void music.reload()
  })

  return (
    <section class="flex min-h-0 flex-1 flex-col bg-surface" aria-label="音乐播放">
      <MusicTopBar />

      <div class="flex min-h-0 flex-1">
        <MusicTree />

        <div class="flex min-h-0 min-w-0 flex-1 flex-col">
          <Show
            when={music.phase !== 'error'}
            fallback={
              <div class="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 text-center">
                <Music class="size-9 text-muted-foreground/40" strokeWidth={1.4} />
                <p class="text-[14px] leading-6 text-muted-foreground">
                  {music.reason === 'no-root' ? '还没有设置音乐目录' : '目录不存在或无法访问'}
                </p>
                <Show when={music.reason === 'no-root'}>
                  <Button variant="outline" size="sm" onClick={() => route.go('settings')}>
                    前往设置
                  </Button>
                </Show>
              </div>
            }
          >
            <MusicPlayer />
          </Show>
        </div>
      </div>
    </section>
  )
}
