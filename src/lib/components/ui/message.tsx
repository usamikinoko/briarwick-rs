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
            'group relative mb-2 overflow-hidden rounded-xl border border-line bg-surface shadow-[0_2px_6px_rgba(0,0,0,0.06),0_8px_20px_-8px_rgba(0,0,0,0.14)]',
            'transition-[opacity,transform] duration-200 ease-out',
            shown() ? 'pointer-events-auto translate-y-0 opacity-100' : 'pointer-events-none translate-y-[6px] opacity-0'
          )}
        >
          <div class="flex items-start gap-2.5 py-2.5 pl-3 pr-2">
            <span class="mt-[1px] shrink-0">
              <Show
                when={props.item.tone === 'success'}
                fallback={
                  <Show
                    when={props.item.tone === 'error'}
                    fallback={<Info class="size-[14px] text-muted-foreground" strokeWidth={2} />}
                  >
                    <CircleAlert class="size-[14px] text-destructive" strokeWidth={2} />
                  </Show>
                }
              >
                <CircleCheck class="size-[14px] text-primary" strokeWidth={2} />
              </Show>
            </span>
            <div class="min-w-0 flex-1">
              <div class="flex items-baseline gap-2">
                <p class="min-w-0 truncate text-[12.5px] font-medium text-foreground">{props.item.title}</p>
                <Show when={props.item.timing || props.item.elapsed > 0}>
                  <span class="ml-auto shrink-0 font-mono text-[10.5px] tabular-nums text-muted-foreground">
                    {elapsedText()}
                  </span>
                </Show>
              </div>
              <Show when={props.item.description}>
                <p class="mt-1 whitespace-pre-line break-words text-[11.5px] leading-[17px] text-muted-foreground">
                  {props.item.description}
                </p>
              </Show>
            </div>
            <button
              type="button"
              class="grid size-5 shrink-0 place-items-center rounded-md text-muted-foreground/60 opacity-0 transition-[opacity,background-color,color] duration-150 hover:bg-foreground/[0.06] hover:text-foreground group-hover:opacity-100 focus-visible:opacity-100"
              aria-label="关闭提示"
              onClick={() => dismissMessage(props.item.id)}
            >
              <X class="size-[12px]" strokeWidth={2.2} />
            </button>
          </div>
          <Show when={determinate() || props.item.duration > 0}>
            <div class="absolute inset-x-0 bottom-0 h-[2px] bg-foreground/[0.07]">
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
      class="pointer-events-none fixed bottom-10 right-3 z-message flex w-[318px] flex-col items-stretch"
      role="region"
      aria-label="消息提示"
      aria-live="polite"
    >
      <For each={messages.items}>{(item) => <MessageBox item={item} />}</For>
    </div>
  )
}
