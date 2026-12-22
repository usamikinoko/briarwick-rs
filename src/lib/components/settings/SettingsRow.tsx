import { Info } from 'lucide-solid'
import { Show, type JSX } from 'solid-js'
import { Tooltip } from '$lib/components/ui/tooltip'
import { cn } from '$lib/utils/cn'

export default function SettingsRow(props: {
  label: string
  hint?: string
  children: JSX.Element
  last?: boolean
}) {
  const hint = () => props.hint ?? ''

  return (
    <div
      class={cn(
        'grid grid-cols-[136px_minmax(0,1fr)] items-center gap-3 border-line px-3 py-1.5',
        !props.last && 'border-b'
      )}
    >
      <div class="flex min-w-0 items-center gap-1">
        <span class="truncate text-[14px] font-medium leading-5 text-foreground">{props.label}</span>
        <Show when={hint()}>
          <Tooltip label={hint()} class="shrink-0">
            <button
              type="button"
              class="grid size-[18px] shrink-0 cursor-help place-items-center rounded-[4px] text-muted-foreground/50 outline-none transition-colors hover:text-muted-foreground focus-visible:text-foreground focus-visible:ring-2 focus-visible:ring-ring/30"
              aria-label={hint()}
            >
              <Info class="size-[18px]" strokeWidth={2} />
            </button>
          </Tooltip>
        </Show>
      </div>

      <div class="flex min-h-7 min-w-0 items-center justify-end gap-2">{props.children}</div>
    </div>
  )
}
