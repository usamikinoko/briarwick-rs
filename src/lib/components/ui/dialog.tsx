import { Dialog as KDialog } from '@kobalte/core/dialog'
import { Show, splitProps, type JSX } from 'solid-js'
import { cn } from '$lib/utils/cn'

export function Modal(props: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  children: JSX.Element
  footer?: JSX.Element
  class?: string
}) {
  return (
    <KDialog open={props.open} onOpenChange={props.onOpenChange}>
      <KDialog.Portal>
        <KDialog.Overlay class="fixed inset-0 z-overlay bg-black/30 backdrop-blur-[2px]" />
        <KDialog.Content
          class={cn(
            'fixed left-1/2 top-1/2 z-overlay w-[calc(100vw-32px)] max-w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-line bg-surface p-4 text-foreground shadow-2xl shadow-black/15 outline-none',
            props.class
          )}
        >
          <KDialog.Title class="text-[13px] font-semibold text-foreground">{props.title}</KDialog.Title>
          <div class="mt-2 text-[12px] leading-relaxed text-muted-foreground">{props.children}</div>
          <Show when={props.footer}>
            <div class="mt-4 flex justify-end gap-2">{props.footer}</div>
          </Show>
        </KDialog.Content>
      </KDialog.Portal>
    </KDialog>
  )
}

export function ConfirmDialogView(props: {
  open: boolean
  title: string
  message: string
  confirmText?: string
  danger?: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <Modal
      open={props.open}
      onOpenChange={(open) => !open && props.onCancel()}
      title={props.title}
      footer={
        <>
          <button
            type="button"
            class="h-8 min-w-[68px] rounded-lg border border-line bg-surface px-3 text-[12.5px] font-medium text-foreground transition-colors hover:border-line-strong hover:bg-foreground/[0.035]"
            onClick={props.onCancel}
          >
            取消
          </button>
          <button
            type="button"
            class={cn(
              'h-8 min-w-[68px] rounded-lg px-3 text-[12.5px] font-medium text-white shadow-sm transition-colors',
              props.danger ? 'bg-destructive hover:bg-destructive/90' : 'bg-primary text-primary-foreground hover:bg-primary/90'
            )}
            onClick={props.onConfirm}
          >
            {props.confirmText ?? '确认'}
          </button>
        </>
      }
    >
      <p class="whitespace-pre-wrap">{props.message}</p>
    </Modal>
  )
}

export function _dialogUnused(props: { onClick?: () => void }) {
  const [local] = splitProps(props, ['onClick'])
  return <div onClick={() => local.onClick?.()} />
}
