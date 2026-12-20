import type { TextCount } from '@ipc/word-count'
import { groupDigits } from './stats'

export default function NotesStats(props: { stats: TextCount }) {
  return (
    <div class="note-stats" aria-label="字数统计">
      <span class="note-stats__item">
        <b>{groupDigits(props.stats.words)}</b>词
      </span>
      <span class="note-stats__item">
        <b>{groupDigits(props.stats.chars)}</b>字符
      </span>
    </div>
  )
}
