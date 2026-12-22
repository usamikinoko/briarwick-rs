import { ListMusic, Repeat, Repeat1, Shuffle, type LucideIcon } from 'lucide-solid'
import type { PlayMode } from '$lib/stores/music.svelte'

export const MODE_LABELS: Record<PlayMode, string> = {
  order: '顺序播放',
  loop: '列表循环',
  single: '单曲循环',
  shuffle: '随机播放'
}

export const MODE_ICONS: Record<PlayMode, LucideIcon> = {
  order: ListMusic,
  loop: Repeat,
  single: Repeat1,
  shuffle: Shuffle
}
