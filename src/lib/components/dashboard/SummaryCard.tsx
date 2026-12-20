import type { LucideIcon } from 'lucide-solid'
import { Show } from 'solid-js'

export default function SummaryCard(props: {
  label: string
  value: string
  unit?: string
  hint?: string
  tone?: 'plain' | 'add' | 'down'
  icon?: LucideIcon
}) {
  return (
    <div class="dash-card">
      <p class="dash-card__head">
        <span class="dash-card__label">{props.label}</span>
        <Show when={props.icon}>
          {(icon) => {
            const Icon = icon()
            return <Icon class="dash-card__icon" strokeWidth={1.8} />
          }}
        </Show>
      </p>
      <p class="dash-card__value" data-tone={props.tone ?? 'plain'}>
        {props.value}
        <Show when={props.unit}>
          <span class="dash-card__unit">{props.unit}</span>
        </Show>
      </p>
      <p class="dash-card__foot">{props.hint ?? ''}</p>
    </div>
  )
}
