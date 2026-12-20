import type { DailyDelta } from '@ipc/contract'
import { createMemo, For, Show } from 'solid-js'
import { formatSigned, shortDate } from './heat'

export default function DivergingBars(props: { days: readonly DailyDelta[] }) {
  const peak = createMemo(() => Math.max(1, ...props.days.map((day) => Math.abs(day.net))))

  return (
    <div class="dash-bars">
      <For each={props.days}>
        {(day) => (
          <div class="dash-bar-row">
            <span class="dash-bar-date">{shortDate(day.date)}</span>

            <span class="dash-bar-track">
              <Show when={day.net !== 0}>
                <i
                  class="dash-bar-fill"
                  data-sign={day.net > 0 ? 'add' : 'del'}
                  style={{ width: `${(Math.abs(day.net) / peak()) * 50}%` }}
                />
              </Show>
            </span>

            <span class="dash-bar-num" data-tone={day.net > 0 ? 'add' : day.net < 0 ? 'down' : 'plain'}>
              {day.net === 0 ? '—' : `${formatSigned(day.net)}`}
            </span>
          </div>
        )}
      </For>
    </div>
  )
}
