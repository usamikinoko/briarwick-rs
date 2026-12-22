import { FileDown, Image as ImageIcon, TriangleAlert } from 'lucide-solid'
import { createEffect, createSignal, Show } from 'solid-js'
import { buttonVariants } from '$lib/components/ui/button'
import { Modal } from '$lib/components/ui/dialog'
import { formatFileSize } from '$lib/utils/format'
import {
  dialogs,
  resolveCompress,
  resolveConfirm,
  resolveName
} from '$lib/stores/dialog.svelte'

export function NameDialog() {
  const request = () => dialogs.name
  const [value, setValue] = createSignal('')
  let input: HTMLInputElement | undefined
  let seeded: string | null = null

  createEffect(() => {
    const current = request()
    if (!current) {
      seeded = null
      return
    }
    const key = current.title + (current.initial ?? '')
    if (seeded === key) return
    seeded = key
    setValue(current.initial ?? '')
    requestAnimationFrame(() => {
      input?.focus()
      input?.select()
    })
  })

  const submit = (event: Event): void => {
    event.preventDefault()
    const trimmed = value().trim()
    if (!trimmed) return
    resolveName(trimmed)
  }

  return (
    <Show when={request()}>
      {(current) => (
        <Modal
          open={true}
          onOpenChange={(open) => !open && resolveName(null)}
          title={current().title}
          footer={
            <>
              <button type="button" class={buttonVariants({ variant: 'outline', size: 'sm', class: 'px-3.5' })} onClick={() => resolveName(null)}>
                取消
              </button>
              <button
                type="button"
                class={buttonVariants({ variant: 'solid', size: 'sm', class: 'px-3.5' })}
                disabled={!value().trim()}
                onClick={() => {
                  const trimmed = value().trim()
                  if (trimmed) resolveName(trimmed)
                }}
              >
                {current().confirmText ?? '确认'}
              </button>
            </>
          }
        >
          <form onSubmit={submit}>
            <input
              ref={input}
              value={value()}
              onInput={(event) => setValue(event.currentTarget.value)}
              class="h-8 w-full rounded-[4px] border border-line bg-surface px-2.5 text-[13px] leading-5 text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/15"
              placeholder={current().placeholder ?? '名称'}
              spellcheck={false}
              autocomplete="off"
              maxlength="64"
            />
          </form>
        </Modal>
      )}
    </Show>
  )
}

export function ConfirmDialog() {
  const request = () => dialogs.confirm
  return (
    <Show when={request()}>
      {(current) => (
        <Modal
          open={true}
          onOpenChange={(open) => !open && resolveConfirm(false)}
          title={current().title}
          footer={
            <>
              <button type="button" class={buttonVariants({ variant: 'outline', size: 'sm', class: 'px-3.5' })} onClick={() => resolveConfirm(false)}>
                取消
              </button>
              <button
                type="button"
                class={buttonVariants({
                  variant: current().danger ? 'destructive' : 'solid',
                  size: 'sm',
                  class: 'px-3.5'
                })}
                onClick={() => resolveConfirm(true)}
              >
                {current().confirmText ?? '确认'}
              </button>
            </>
          }
        >
          <p class="whitespace-pre-wrap text-[13px] leading-6 text-foreground">{current().message}</p>
        </Modal>
      )}
    </Show>
  )
}

function compressSummary(request: {
  message: string
  count?: number
  width?: number
  height?: number
}): string {
  if (request.count && request.count > 1) return `${request.count} 张图像超出上限`
  if (request.width && request.height) return `${request.width} × ${request.height}`
  return request.message ? '图像体积超出上限' : ''
}

export function CompressDialog() {
  const request = () => dialogs.compress
  return (
    <Show when={request()}>
      {(current) => (
        <Modal
          open={true}
          onOpenChange={(open) => !open && resolveCompress('abort')}
          title={current().title}
          footer={
            <button
              type="button"
              class={buttonVariants({ variant: 'ghost', size: 'sm', class: 'px-3 text-muted-foreground' })}
              onClick={() => resolveCompress('abort')}
            >
              取消
            </button>
          }
        >
          <div class="flex items-center gap-2.5">
            <span class="grid size-7 shrink-0 place-items-center rounded-[4px] bg-accent text-foreground">
              <TriangleAlert class="size-4" strokeWidth={1.9} />
            </span>
            <p class="min-w-0 flex-1 truncate text-[13px] font-medium leading-5 text-foreground">
              {compressSummary(current())}
            </p>
          </div>

          <Show when={current().size || current().limit}>
            <div class="mt-3 flex flex-wrap items-center gap-1.5">
              <Show when={current().size}>
                {(size) => (
                  <span class="inline-flex h-6 items-center gap-1.5 rounded-[3px] border border-line bg-muted/40 px-2 text-[12px] leading-none text-muted-foreground">
                    {current().count && current().count! > 1 ? '合计' : '当前'}
                    <b class="font-medium tabular-nums text-foreground">{formatFileSize(size())}</b>
                  </span>
                )}
              </Show>
              <Show when={current().limit}>
                {(limit) => (
                  <span class="inline-flex h-6 items-center gap-1.5 rounded-[3px] border border-line bg-muted/40 px-2 text-[12px] leading-none text-muted-foreground">
                    上限
                    <b class="font-medium tabular-nums text-foreground">{formatFileSize(limit())}</b>
                  </span>
                )}
              </Show>
            </div>
          </Show>

          <div class="mt-3 flex gap-2">
            <button
              type="button"
              class="flex h-8 min-w-0 flex-1 items-center justify-center gap-2 rounded-[4px] bg-primary px-2.5 text-primary-foreground outline-none transition-colors hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring/40"
              onClick={() => resolveCompress('compress')}
            >
              <FileDown class="size-4 shrink-0" strokeWidth={1.9} />
              <span class="truncate text-[13px] font-medium leading-5">压缩导入</span>
            </button>

            <button
              type="button"
              class="flex h-8 min-w-0 flex-1 items-center justify-center gap-2 rounded-[4px] border border-line bg-surface px-2.5 text-foreground outline-none transition-colors hover:border-line-strong hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/40"
              onClick={() => resolveCompress('original')}
            >
              <ImageIcon class="size-4 shrink-0 text-muted-foreground" strokeWidth={1.9} />
              <span class="truncate text-[13px] font-medium leading-5">原样导入</span>
            </button>
          </div>
        </Modal>
      )}
    </Show>
  )
}
