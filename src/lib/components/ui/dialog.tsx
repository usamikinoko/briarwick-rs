import { Dialog as KDialog } from '@kobalte/core/dialog'
import { X } from 'lucide-solid'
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
          <div class="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-line px-4">
            <KDialog.Title class="truncate text-sm font-semibold text-foreground">{props.title}</KDialog.Title>
            <KDialog.CloseButton
              aria-label="关闭"
              class="flex size-7 shrink-0 items-center justify-center rounded-[4px] text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/30"
            >
              <X class="size-3.5" strokeWidth={2} />
            </KDialog.CloseButton>
          </div>
          <div class="min-h-0 flex-1 overflow-y-auto px-4 py-4 text-sm leading-6 text-muted-foreground">
            {props.children}
          </div>
          <Show when={props.footer}>
            <div class="flex shrink-0 items-center justify-end gap-2 border-t border-line px-4 py-3">
              {props.footer}
            </div>
          </Show>
        </KDialog.Content>
      </KDialog.Portal>
    </KDialog>
  )
}
