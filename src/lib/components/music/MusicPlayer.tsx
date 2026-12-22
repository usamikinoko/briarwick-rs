import {
  LoaderCircle,
  Music2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
  Volume1,
  Volume2,
  VolumeX
} from 'lucide-solid'
import { createMemo, For, Show } from 'solid-js'
import { Dynamic } from 'solid-js/web'
import { Button } from '$lib/components/ui/button'
import { music, PLAYBACK_SPEEDS } from '$lib/stores/music.svelte'
import { cn } from '$lib/utils/cn'
import { formatTime } from './format'
import { MODE_ICONS, MODE_LABELS } from './mode'

export default function MusicPlayer() {
  const playlistSize = createMemo(() => music.playlistOf(music.current).length)
  const volumeIcon = () =>
    music.volume <= 0 ? VolumeX : music.volume < 50 ? Volume1 : Volume2

  return (
    <div class="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div class="mx-auto flex h-full w-full max-w-[720px] flex-col items-center justify-center gap-6 px-8 py-8">
        <div class="mx-auto grid size-44 shrink-0 place-items-center rounded-full border border-line bg-accent/70 shadow-floating">
          <div
            class="grid size-36 animate-spin place-items-center rounded-full bg-surface shadow-soft motion-reduce:animate-none"
            style={{ 'animation-duration': '18s', 'animation-play-state': music.playing ? 'running' : 'paused' }}
          >
            <Show
              when={!music.loading}
              fallback={<LoaderCircle class="size-12 animate-spin text-muted-foreground" strokeWidth={1.6} />}
            >
              <Music2 class="size-14 text-primary" strokeWidth={1.5} />
            </Show>
          </div>
        </div>

        <div class="mx-auto w-full text-center">
          <p class="truncate text-[20px] font-semibold leading-7 text-foreground">
            {music.current?.name ?? '未在播放'}
          </p>
          <p class="mt-1 truncate text-[13px] leading-5 text-muted-foreground">
            {music.current
              ? `${music.current.dirName} · 当前目录 ${playlistSize()} 首`
              : ' '}
          </p>
        </div>

        <div class="mx-auto flex w-full items-center gap-4">
          <span class="w-14 shrink-0 text-right text-[13px] tabular-nums leading-5 text-muted-foreground">
            {formatTime(music.time)}
          </span>
          <input
            type="range"
            class="min-w-0 flex-1"
            min="0"
            max={Math.max(music.duration, 0)}
            step="0.1"
            value={Math.min(music.time, music.duration || 0)}
            disabled={!music.current || music.duration <= 0}
            aria-label="播放进度"
            onInput={(event) => music.seek(Number(event.currentTarget.value))}
          />
          <span class="w-14 shrink-0 text-[13px] tabular-nums leading-5 text-muted-foreground">
            {formatTime(music.duration)}
          </span>
        </div>

        <div class="mx-auto flex items-center justify-center gap-2.5">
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
          <button
            type="button"
            class="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground outline-none transition-transform hover:bg-primary/90 active:scale-95 focus-visible:ring-2 focus-visible:ring-ring/40"
            aria-label={music.playing ? '暂停' : '播放'}
            onClick={() => music.togglePlay()}
          >
            <Show when={music.playing} fallback={<Play class="size-6" strokeWidth={2.1} />}>
              <Pause class="size-6" strokeWidth={2.1} />
            </Show>
          </button>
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
        </div>

        <div class="mx-auto flex items-center gap-1 rounded-[4px] bg-muted/60 p-1.5" role="group" aria-label="播放倍速">
          <For each={PLAYBACK_SPEEDS}>
            {(rate) => (
              <button
                type="button"
                class={cn(
                  'flex h-8 items-center rounded-[4px] px-3 text-[13px] font-medium leading-none transition-colors',
                  music.speed === rate
                    ? 'bg-surface text-foreground shadow-soft'
                    : 'text-muted-foreground hover:text-foreground'
                )}
                aria-pressed={music.speed === rate}
                onClick={() => music.setSpeed(rate)}
              >
                {rate}x
              </button>
            )}
          </For>
        </div>

        <div class="mx-auto flex w-full max-w-[360px] items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            class="text-muted-foreground"
            tooltip={music.volume === 0 ? '恢复音量' : '静音'}
            onClick={() => music.toggleMute()}
          >
            <Dynamic component={volumeIcon()} class="size-[18px]" strokeWidth={1.9} />
          </Button>
          <input
            type="range"
            class="min-w-0 flex-1"
            min="0"
            max="100"
            step="1"
            value={music.volume}
            aria-label="音量"
            onInput={(event) => music.setVolume(Number(event.currentTarget.value))}
          />
          <span class="w-9 shrink-0 text-right text-[13px] tabular-nums leading-5 text-muted-foreground">
            {music.volume}
          </span>
        </div>
      </div>
    </div>
  )
}
