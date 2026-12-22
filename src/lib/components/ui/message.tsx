import { CircleAlert, CircleCheck, Info, X } from 'lucide-solid'
import { createEffect, createSignal, For, Show } from 'solid-js'
import { dismissMessage, messages, type MessageItem } from '$lib/stores/message.svelte'
import { cn } from '$lib/utils/cn'

function MessageBox(props: { item: MessageItem }) {
  const [open, setOpen] = createSignal(false)
  createEffect(() => {
    const frame = requestAnimationFrame(() => setOpen(true))
    return () => cancelAnimationFrame(frame)
  })
  const shown = () => open() && !props.item.leaving
  const elapsedText = () => {
    if (props.item.elapsed < 60_000) return `${(props.item.elapsed / 1000).toFixed(1)}s`
    const total = Math.floor(props.item.elapsed / 1000)
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
  }
  const determinate = () => props.item.progress !== null
  const width = () => `${Math.round(Math.min(Math.max(props.item.progress ?? 0, 0), 1) * 1000) / 10}%`

  return (
    <div
      class="grid transition-[grid-template-rows] duration-200 ease-out"
      style={{ 'grid-template-rows': shown() ? '1fr' : '0fr' }}
    >
      <div class="min-h-0 overflow-hidden">
        <div
          class={cn(
            'group relative mb-2.5 overflow-hidden rounded-[4px] border border-line bg-popover px-4 py-3 shadow-floating',
            'transition-[opacity,transform] duration-200 ease-out',
            shown() ? 'pointer-events-auto translate-y-0 opacity-100' : 'pointer-events-none translate-y-2 opacity-0'
          )}
        >
          <div class="flex items-start gap-3 pr-8">
            <span class="mt-0.5 shrink-0">
              <Show
                when={props.item.tone === 'success'}
                fallback={
                  <Show
                    when={props.item.tone === 'error'}
                    fallback={<Info class="size-[18px] text-muted-foreground" strokeWidth={2} />}
                  >
                    <CircleAlert class="size-[18px] text-destructive" strokeWidth={2} />
                  </Show>
                }
              >
                <CircleCheck class="size-[18px] text-foreground" strokeWidth={2} />
              </Show>
            </span>
            <div class="min-w-0 flex-1">
              <div class="flex items-baseline gap-2">
                <p class="min-w-0 truncate text-[14px] font-semibold leading-6 tracking-[-0.01em] text-foreground">
                  {props.item.title}
                </p>
                <Show when={props.item.timing || props.item.elapsed > 0}>
                  <span class="ml-auto shrink-0 font-mono text-[13px] tabular-nums leading-5 text-muted-foreground">
                    {elapsedText()}
                  </span>
                </Show>
              </div>
              <Show when={props.item.description}>
                <p
                  class={cn(
                    'mt-1 line-clamp-2 whitespace-pre-line break-words text-[13px] leading-5 text-muted-foreground',
                    props.item.timing && 'min-h-[2.9em]'
                  )}
                >
                  {props.item.description}
                </p>
              </Show>
            </div>
          </div>
          <button
            type="button"
            class="absolute right-2.5 top-2.5 grid size-6 place-items-center rounded-[3px] text-muted-foreground opacity-0 outline-none transition hover:bg-accent hover:text-foreground focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring/40 group-hover:opacity-100"
            aria-label="关闭提示"
            onClick={() => dismissMessage(props.item.id)}
          >
            <X class="size-[18px]" strokeWidth={2.2} />
          </button>
          <Show when={determinate() || props.item.duration > 0}>
            <div class="absolute inset-x-0 bottom-0 h-[3px] bg-accent/60">
              <Show
                when={determinate()}
                fallback={
                  <div
                    class="bw-msg-countdown h-full w-full bg-primary/60"
                    style={{ 'animation-duration': `${props.item.duration}ms` }}
                  />
                }
              >
                <div class="h-full bg-primary/80 transition-[width] duration-200 ease-out" style={{ width: width() }} />
              </Show>
            </div>
          </Show>
        </div>
      </div>
    </div>
  )
}

export function MessageStack() {
  return (
    <div
      class="pointer-events-none fixed bottom-4 right-4 z-message flex w-[360px] max-w-[calc(100vw-32px)] flex-col items-stretch"
      role="region"
      aria-label="消息提示"
      aria-live="polite"
    >
      <For each={messages.items}>{(item) => <MessageBox item={item} />}</For>
    </div>
  )
}
