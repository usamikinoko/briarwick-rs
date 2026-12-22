import { Dialog as KDialog } from '@kobalte/core/dialog'
import { Show, type JSX } from 'solid-js'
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
        <KDialog.Overlay class="bw-dialog-overlay fixed inset-0 z-overlay bg-black/30 dark:bg-black/60" />
        <KDialog.Content
          class={cn(
            'bw-dialog-content fixed left-1/2 top-1/2 z-overlay flex max-h-[86vh] w-[calc(100vw-32px)] max-w-[420px] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[4px] border border-line bg-surface text-foreground shadow-floating outline-none',
            props.class
          )}
        >
          <div class="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-line px-5">
            <KDialog.Title class="truncate text-base font-semibold leading-6 text-foreground">{props.title}</KDialog.Title>
          </div>
          <div class="min-h-0 flex-1 overflow-y-auto px-5 py-4 text-[13px] leading-6 text-muted-foreground">
            {props.children}
          </div>
          <Show when={props.footer}>
            <div class="flex shrink-0 items-center justify-end gap-2.5 border-t border-line px-5 py-2.5">
              {props.footer}
            </div>
          </Show>
        </KDialog.Content>
      </KDialog.Portal>
    </KDialog>
  )
}
