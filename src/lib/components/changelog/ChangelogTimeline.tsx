import type { ChangelogDay } from '@ipc/contract'
import { For } from 'solid-js'
import ChangelogDayGroup from './ChangelogDayGroup'

export default function ChangelogTimeline(props: { days: readonly ChangelogDay[] }) {
  return (
    <div class="flex flex-col gap-7">
      <For each={props.days}>{(day) => <ChangelogDayGroup day={day} />}</For>
    </div>
  )
}
