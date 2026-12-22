import { Show } from 'solid-js'
import { cn } from '$lib/utils/cn'
import { tagTone } from './tag-tone'

export default function TagBadge(props: { tag: string }) {
  return (
    <Show when={props.tag}>
      <span
        class={cn(
          'inline-flex h-6 shrink-0 items-center rounded-[3px] border px-2.5 text-[14px] leading-none',
          tagTone(props.tag)
        )}
      >
        {props.tag}
      </span>
    </Show>
  )
}
