import { Check, ChevronDown, Palette } from 'lucide-solid'
import { For } from 'solid-js'
import { PRIMARY_COLORS } from '@ipc/contract'
import { DropdownMenu } from '$lib/components/ui/dropdown-menu'
import { Tooltip } from '$lib/components/ui/tooltip'

export default function PrimaryColorSelect(props: {
  value: string
  onchange: (next: string) => void
  oncustom: () => void
}) {
  const current = () => PRIMARY_COLORS.find((c) => c.value === props.value)
  const currentName = () => current()?.name ?? '自定义'

  return (
    <div class="flex shrink-0 items-center gap-2">
      <DropdownMenu.Root>
        <DropdownMenu.Trigger
          class="flex h-8 w-32 shrink-0 items-center justify-between gap-2.5 rounded-[4px] border border-line bg-surface px-2.5 text-[14px] leading-5 text-foreground outline-none transition-colors hover:border-line-strong focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/15 data-[expanded]:border-ring data-[expanded]:ring-2 data-[expanded]:ring-ring/15"
          aria-label="主题色"
        >
          <span class="flex min-w-0 items-center gap-2">
            <span
              class="size-[18px] shrink-0 rounded-[3px] ring-1 ring-inset ring-line"
              style={`background: hsl(${props.value})`}
            />
            <span class="truncate">{currentName()}</span>
          </span>
          <ChevronDown class="size-[18px] shrink-0 text-muted-foreground" strokeWidth={1.9} />
        </DropdownMenu.Trigger>

        <DropdownMenu.Content class="min-w-32">
          <For each={PRIMARY_COLORS}>
            {(color) => (
              <DropdownMenu.Item
                class="justify-start gap-2"
                onSelect={() => props.onchange(color.value)}
              >
                <span
                  class="size-[18px] shrink-0 rounded-[3px] ring-1 ring-inset ring-line"
                  style={`background: hsl(${color.value})`}
                />
                <span>{color.name}</span>
                {color.value === props.value && (
                  <Check class="ml-auto size-[18px] shrink-0 text-primary" strokeWidth={2.6} />
                )}
              </DropdownMenu.Item>
            )}
          </For>
        </DropdownMenu.Content>
      </DropdownMenu.Root>

      <Tooltip label="自定义颜色" class="shrink-0">
        <button
          type="button"
          class="grid size-8 shrink-0 place-items-center rounded-[4px] border border-line bg-surface text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/15"
          aria-label="自定义颜色"
          onClick={props.oncustom}
        >
          <Palette class="size-[18px]" strokeWidth={1.9} />
        </button>
      </Tooltip>
    </div>
  )
}
