import {
  Music2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward
} from 'lucide-solid'
import { Dynamic } from 'solid-js/web'
import { Show } from 'solid-js'
import { Button } from '$lib/components/ui/button'
import { music } from '$lib/stores/music.svelte'
import { cn } from '$lib/utils/cn'
import { MODE_ICONS, MODE_LABELS } from './mode'

export default function MusicTopBar() {
  return (
    <header class="flex h-12 shrink-0 items-center justify-between gap-4 border-b border-line bg-surface px-5">
      <div class="flex min-w-0 items-center gap-3">
        <span class="grid size-8 shrink-0 place-items-center rounded-[4px] bg-accent text-foreground">
          <Music2 class="size-[18px]" strokeWidth={1.9} />
        </span>
        <div class="min-w-0">
          <p class="truncate text-[15px] font-semibold leading-5 text-foreground">
            {music.current?.name ?? '音乐播放'}
          </p>
          <Show when={music.current}>
            {(track) => (
              <p class="truncate text-[14px] leading-4 text-muted-foreground">
                {track().dirName}
              </p>
            )}
          </Show>
        </div>
      </div>

      <div class="flex shrink-0 items-center gap-1.5">
        <Button
          variant="ghost"
          size="icon"
          class="text-muted-foreground"
          tooltip={MODE_LABELS[music.mode]}
          onClick={() => music.cycleMode()}
        >
          <Dynamic component={MODE_ICONS[music.mode]} class="size-[18px]" strokeWidth={1.9} />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          class="text-muted-foreground"
          tooltip="上一首"
          onClick={() => music.previous()}
        >
          <SkipBack class="size-[18px]" strokeWidth={2} />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          class="text-muted-foreground"
          tooltip="倒退 15 秒"
          disabled={!music.current}
          onClick={() => music.seekBy(-15)}
        >
          <RotateCcw class="size-[18px]" strokeWidth={1.9} />
        </Button>
        <Button
          variant="solid"
          size="icon"
          tooltip={music.playing ? '暂停' : '播放'}
          aria-label={music.playing ? '暂停' : '播放'}
          onClick={() => music.togglePlay()}
        >
          <Show when={music.playing} fallback={<Play class="size-[18px]" strokeWidth={2.2} />}>
            <Pause class="size-[18px]" strokeWidth={2.2} />
          </Show>
        </Button>
        <Button
          variant="ghost"
          size="icon"
          class="text-muted-foreground"
          tooltip="快进 15 秒"
          disabled={!music.current}
          onClick={() => music.seekBy(15)}
        >
          <RotateCw class="size-[18px]" strokeWidth={1.9} />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          class="text-muted-foreground"
          tooltip="下一首"
          onClick={() => music.next()}
        >
          <SkipForward class="size-[18px]" strokeWidth={2} />
        </Button>
        <span
          class={cn(
            'ml-1.5 w-12 text-right text-[14px] tabular-nums leading-5 text-muted-foreground'
          )}
        >
          {music.speed}x
        </span>
      </div>
    </header>
  )
}
