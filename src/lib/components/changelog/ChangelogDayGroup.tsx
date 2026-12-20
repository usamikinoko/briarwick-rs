import type { ChangelogDay } from '@ipc/contract'
import { For } from 'solid-js'
import TagBadge from './TagBadge'

export default function ChangelogDayGroup(props: { day: ChangelogDay }) {
  return (
    <section class="flex flex-col gap-3">
      <h2 class="flex items-baseline gap-2">
        <span class="font-mono text-[12px] font-medium tabular-nums text-foreground">{props.day.date}</span>
        <span class="text-[10.5px] text-muted-foreground">{props.day.items.length} 条</span>
      </h2>

      <ol class="flex flex-col gap-3 border-l border-line pl-4">
        <For each={props.day.items}>
          {(item) => (
            <li class="relative">
              <span
                class="absolute -left-5 top-[5px] size-[7px] rounded-full border border-line-strong bg-surface"
                aria-hidden="true"
              />

              <div class="flex items-center gap-2">
                <time class="font-mono text-[11px] tabular-nums text-muted-foreground">{item.time}</time>
                <TagBadge tag={item.tag} />
              </div>

              <p class="mt-1.5 text-[12.5px] leading-relaxed text-foreground/85">{item.text}</p>
            </li>
          )}
        </For>
      </ol>
    </section>
  )
}
