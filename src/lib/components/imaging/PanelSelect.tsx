import { Check, ChevronDown } from 'lucide-solid'
import { For, Show } from 'solid-js'
import { DropdownMenu } from '$lib/components/ui/dropdown-menu'

export function PanelSelect(props: {
  value: string
  options: readonly { readonly id: string; readonly name: string }[]
  onchange: (next: string) => void
  ariaLabel: string
}) {
  const current = () => props.options.find((option) => option.id === props.value) ?? props.options[0]

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        type="button"
        class="flex h-8 w-full items-center justify-between gap-2.5 rounded-[4px] border border-line bg-surface px-2.5 text-[14px] leading-5 text-foreground outline-none transition-colors hover:border-input focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/15 data-[expanded]:border-ring data-[expanded]:ring-2 data-[expanded]:ring-ring/15"
        aria-label={props.ariaLabel}
      >
        <span class="truncate">{current()?.name}</span>
        <ChevronDown class="size-[18px] shrink-0 text-muted-foreground" strokeWidth={1.9} />
      </DropdownMenu.Trigger>

      <DropdownMenu.Content class="w-[var(--kb-popper-anchor-width)] min-w-0">
        <For each={props.options}>
          {(option) => (
            <DropdownMenu.Item class="justify-between gap-3" onSelect={() => props.onchange(option.id)}>
              <span>{option.name}</span>
              <Show when={option.id === props.value}>
                <Check class="size-[18px] text-primary" strokeWidth={2.6} />
              </Show>
            </DropdownMenu.Item>
          )}
        </For>
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  )
}

export default PanelSelect
