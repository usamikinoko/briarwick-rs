import type { DailyDelta } from '@ipc/contract'
import { createMemo, createSignal, For, Show } from 'solid-js'
import { buildGrid, formatSigned, levelOf, WEEKDAYS, todayKey } from './heat'

const TIP_HALF = 76

export default function HeatmapGrid(props: {
  days: readonly DailyDelta[]
  title: string
  unit?: string
}) {
  const grid = createMemo(() => buildGrid(props.days))
  const today = todayKey()
  const unit = () => props.unit ?? '字'
  const [tip, setTip] = createSignal<{ x: number; y: number; date: string; net: number } | null>(null)

  function signOf(net: number): 'add' | 'del' | null {
    return net > 0 ? 'add' : net < 0 ? 'del' : null
  }

  function monthSpan(index: number): number {
    return Math.min(3, grid().columns.length - index)
  }

  function tight(index: number): string | undefined {
    return monthSpan(index) < 2 ? 'true' : undefined
  }

  function track(event: PointerEvent): void {
    const el = (event.target as HTMLElement | null)?.closest<HTMLElement>('[data-date]')
    if (!el) {
      setTip(null)
      return
    }

    const host = event.currentTarget as HTMLElement
    const rect = host.getBoundingClientRect()
    const min = TIP_HALF - rect.left
    const max = window.innerWidth - rect.left - TIP_HALF
    const x = Math.min(Math.max(event.clientX - rect.left, min), Math.max(min, max))
    setTip({
      x,
      y: event.clientY - rect.top - 10,
      date: el.dataset.date ?? '',
      net: Number(el.dataset.net ?? 0)
    })
  }

  return (
    <div class="dash-panel">
      <div class="dash-panel__head">
        <p class="dash-panel__title">{props.title}</p>

        <div class="dash-legend" aria-hidden="true">
          <span class="dash-legend__cap">减</span>
          <For each={[4, 3, 2, 1]}>
            {(level) => <i class="dash-cell dash-legend__cell" data-sign="del" data-level={level} />}
          </For>
          <i class="dash-cell dash-legend__cell" />
          <For each={[1, 2, 3, 4]}>
            {(level) => <i class="dash-cell dash-legend__cell" data-sign="add" data-level={level} />}
          </For>
          <span class="dash-legend__cap">增</span>
        </div>
      </div>

      <div
        class="dash-heat"
        role="group"
        aria-label={props.title}
        style={`--dash-cols: ${grid().columns.length}`}
        onPointerMove={track}
        onPointerLeave={() => setTip(null)}
      >
        <div class="dash-heat__body">
          <div class="dash-heat__months">
            <For each={grid().months}>
              {(month) => (
                <span
                  class="dash-heat__month"
                  data-tight={tight(month.index)}
                  style={{ 'grid-column': `${month.index + 1} / span ${monthSpan(month.index)}` }}
                >
                  {month.label}
                </span>
              )}
            </For>
          </div>

          <div class="dash-heat__weekdays">
            <For each={WEEKDAYS}>{(label) => <span class="dash-heat__weekday">{label}</span>}</For>
          </div>

          <div class="dash-heat__cells" aria-hidden="true">
            <For each={grid().columns}>
              {(column) => (
                <For each={column.cells}>
                  {(day) => (
                    <Show when={day} fallback={<i class="dash-cell is-blank" />}>
                      {(item) => {
                        const sign = () => signOf(item().net)
                        return (
                          <i
                            class="dash-cell"
                            data-date={item().date}
                            data-net={item().net}
                            data-sign={sign() ?? undefined}
                            data-level={sign() ? levelOf(item().net, grid().levels) : undefined}
                            data-today={item().date === today ? 'true' : undefined}
                          />
                        )
                      }}
                    </Show>
                  )}
                </For>
              )}
            </For>
          </div>
        </div>

        <Show when={tip()} keyed>
          {(current) => (
            <div class="dash-tip" style={{ left: `${current.x}px`, top: `${current.y}px` }}>
              <p class="dash-tip__date">{current.date}</p>
              <p class="dash-tip__row" data-sign={signOf(current.net) ?? undefined}>
                {formatSigned(current.net)} {unit()}
              </p>
            </div>
          )}
        </Show>
      </div>
    </div>
  )
}
