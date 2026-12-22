import { FileDown } from 'lucide-solid'
import { createEffect, createSignal, Show } from 'solid-js'
import { buttonVariants } from '$lib/components/ui/button'
import { Modal } from '$lib/components/ui/dialog'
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
              <button type="button" class={buttonVariants({ variant: 'outline', size: 'sm', class: 'px-3' })} onClick={() => resolveName(null)}>
                取消
              </button>
              <button
                type="button"
                class={buttonVariants({ variant: 'solid', size: 'sm', class: 'px-3' })}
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
              class="h-8 w-full rounded-[4px] border border-line bg-surface px-2.5 text-[14px] leading-5 text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/15"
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
              <button type="button" class={buttonVariants({ variant: 'outline', size: 'sm', class: 'px-3' })} onClick={() => resolveConfirm(false)}>
                取消
              </button>
              <button
                type="button"
                class={buttonVariants({
                  variant: current().danger ? 'destructive' : 'solid',
                  size: 'sm',
                  class: 'px-3'
                })}
                onClick={() => resolveConfirm(true)}
              >
                {current().confirmText ?? '确认'}
              </button>
            </>
          }
        >
          <p class="whitespace-pre-wrap text-[14px] leading-6 text-foreground">{current().message}</p>
        </Modal>
      )}
    </Show>
  )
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
          class="max-w-[420px]"
          footer={
            <>
              <button type="button" class={buttonVariants({ variant: 'outline', size: 'sm' })} onClick={() => resolveCompress('abort')}>
                取消
              </button>
              <button type="button" class={buttonVariants({ variant: 'outline', size: 'sm' })} onClick={() => resolveCompress('original')}>
                不压缩，原样
              </button>
              <button type="button" class={buttonVariants({ variant: 'solid', size: 'sm' })} onClick={() => resolveCompress('compress')}>
                <FileDown class="size-[18px]" strokeWidth={1.9} />
                压缩后导入
              </button>
            </>
          }
        >
          <p class="whitespace-pre-wrap text-[14px] leading-6 text-foreground">{current().message}</p>
        </Modal>
      )}
    </Show>
  )
}
