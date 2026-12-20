import { Show } from 'solid-js'
import { cn } from '$lib/utils/cn'
import { tagTone } from './tag-tone'

export default function TagBadge(props: { tag: string }) {
  return (
    <Show when={props.tag}>
      <span
        class={cn(
          'inline-flex h-[18px] shrink-0 items-center rounded border px-1.5 text-[11px] leading-none',
          tagTone(props.tag)
        )}
      >
        {props.tag}
      </span>
    </Show>
  )
}
