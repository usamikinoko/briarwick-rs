import type { Component, JSX } from 'solid-js'
import { Show } from 'solid-js'
import { Dynamic } from 'solid-js/web'
import type { LucideProps } from 'lucide-solid'
import { cn } from '$lib/utils/cn'

export function PageHeader(props: {
  icon: Component<LucideProps>
  title: string
  meta?: JSX.Element
  children?: JSX.Element
  class?: string
}) {
  return (
    <header
      class={cn(
        'flex h-11 shrink-0 items-center justify-between gap-4 border-b border-line bg-surface px-4',
        props.class
      )}
    >
      <div class="flex min-w-0 items-center gap-2.5">
        <Dynamic
          component={props.icon}
          class="size-[18px] shrink-0 text-muted-foreground"
          strokeWidth={1.9}
        />
        <h1 class="shrink-0 text-base font-semibold leading-6 text-foreground">{props.title}</h1>
        <Show when={props.meta}>
          <div class="flex min-w-0 items-center gap-2.5">{props.meta}</div>
        </Show>
      </div>

      <Show when={props.children}>
        <div class="flex shrink-0 items-center gap-2.5">{props.children}</div>
      </Show>
    </header>
  )
}
