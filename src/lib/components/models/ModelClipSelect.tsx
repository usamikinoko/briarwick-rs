import { Check, ChevronDown } from 'lucide-solid'
import { For, Show } from 'solid-js'
import { DropdownMenu } from '$lib/components/ui/dropdown-menu'
import { Tooltip } from '$lib/components/ui/tooltip'

export default function ModelClipSelect(props: {
  clips: readonly string[]
  index: number
  onSelect: (index: number) => void
}) {
  return (
    <DropdownMenu.Root>
      <Tooltip label={`选择动画（共 ${props.clips.length} 段）`}>
        <DropdownMenu.Trigger
          type="button"
          class="flex h-8 w-32 shrink-0 items-center justify-between gap-2 rounded-[4px] border border-line bg-surface pl-3 pr-2 text-[13px] leading-5 text-foreground outline-none transition-colors hover:border-input focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/15 data-[expanded]:border-ring data-[expanded]:ring-2 data-[expanded]:ring-ring/15"
          aria-label="选择动画"
        >
          <span class="truncate">{props.clips[props.index] ?? ''}</span>
          <ChevronDown class="size-3.5 shrink-0 text-muted-foreground/70" strokeWidth={1.9} />
        </DropdownMenu.Trigger>
      </Tooltip>

      <DropdownMenu.Content class="min-w-[160px] max-w-[280px]">
        <For each={props.clips}>
          {(name, order) => (
            <DropdownMenu.Item class="justify-between gap-3 px-3" onSelect={() => props.onSelect(order())}>
              <span class="truncate">{name}</span>
              <Show when={order() === props.index}>
                <Check class="size-3.5 shrink-0 text-primary" strokeWidth={2.6} />
              </Show>
            </DropdownMenu.Item>
          )}
        </For>
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  )
}
