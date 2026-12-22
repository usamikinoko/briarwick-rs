import { CircleAlert, CircleCheck, Info, LoaderCircle, X } from 'lucide-solid'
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
  const percent = () =>
    props.item.progress === null
      ? null
      : Math.round(Math.min(Math.max(props.item.progress, 0), 1) * 100)
  const width = () => `${Math.round(Math.min(Math.max(props.item.progress ?? 0, 0), 1) * 1000) / 10}%`
  const active = () => props.item.timing && props.item.tone === 'info'
  const iconBox = () =>
    cn(
      'grid size-7 shrink-0 place-items-center rounded-[4px]',
      props.item.tone === 'success'
        ? 'bg-accent text-foreground'
        : props.item.tone === 'error'
          ? 'bg-destructive/10 text-destructive'
          : active()
            ? 'bg-accent text-foreground'
            : 'bg-muted text-muted-foreground'
    )

  return (
    <div
      class="grid transition-[grid-template-rows] duration-200 ease-out"
      style={{ 'grid-template-rows': shown() ? '1fr' : '0fr' }}
    >
      <div class="min-h-0 overflow-hidden">
        <div
          class={cn(
            'group relative mb-2 overflow-hidden rounded-[4px] border border-line bg-popover shadow-floating',
            'transition-[opacity,transform] duration-200 ease-out',
            shown() ? 'pointer-events-auto translate-y-0 opacity-100' : 'pointer-events-none translate-y-2 opacity-0'
          )}
        >
          <div class="flex items-start gap-2.5 px-3 py-2.5">
            <span class={iconBox()}>
              <Show
                when={props.item.tone === 'success'}
                fallback={
                  <Show
                    when={props.item.tone === 'error'}
                    fallback={
                      <Show
                        when={active()}
                        fallback={<Info class="size-4" strokeWidth={2} />}
                      >
                        <LoaderCircle class="size-4 animate-spin" strokeWidth={2} />
                      </Show>
                    }
                  >
                    <CircleAlert class="size-4" strokeWidth={2} />
                  </Show>
                }
              >
                <CircleCheck class="size-4" strokeWidth={2} />
              </Show>
            </span>

            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-1.5 pr-5">
                <p class="min-w-0 flex-1 truncate text-[13px] font-semibold leading-5 tracking-[-0.01em] text-foreground">
                  {props.item.title}
                </p>
                <Show when={determinate() && props.item.timing}>
                  <span class="shrink-0 text-[12px] font-medium leading-5 tabular-nums text-foreground/75">
                    {percent()}%
                  </span>
                </Show>
                <Show when={props.item.timing || props.item.elapsed > 0}>
                  <span class="inline-flex h-5 shrink-0 items-center rounded-[3px] bg-muted px-1.5 font-mono text-[12px] tabular-nums leading-none text-muted-foreground">
                    {elapsedText()}
                  </span>
                </Show>
              </div>

              <Show when={props.item.description}>
                <p class="mt-1 line-clamp-2 whitespace-pre-line break-words text-[12px] leading-4 text-muted-foreground">
                  {props.item.description}
                </p>
              </Show>

              <Show when={determinate()}>
                <div class="mt-2 h-1 w-full overflow-hidden rounded-full bg-accent">
                  <div
                    class="h-full rounded-full bg-primary transition-[width] duration-200 ease-out"
                    style={{ width: width() }}
                  />
                </div>
              </Show>
            </div>
          </div>

          <button
            type="button"
            class="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-[3px] text-muted-foreground opacity-55 outline-none transition hover:bg-accent hover:text-foreground hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring/40"
            aria-label="关闭提示"
            onClick={() => dismissMessage(props.item.id)}
          >
            <X class="size-3.5" strokeWidth={2.2} />
          </button>

          <Show when={!determinate() && props.item.duration > 0}>
            <div class="absolute inset-x-0 bottom-0 h-[2px] bg-accent/70">
              <div
                class="bw-msg-countdown h-full w-full bg-primary/60"
                style={{ 'animation-duration': `${props.item.duration}ms` }}
              />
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
      class="pointer-events-none fixed bottom-4 right-4 z-message flex w-[320px] max-w-[calc(100vw-32px)] flex-col items-stretch"
      role="region"
      aria-label="消息提示"
      aria-live="polite"
    >
      <For each={messages.items}>{(item) => <MessageBox item={item} />}</For>
    </div>
  )
}
