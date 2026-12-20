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
    <div class="flex shrink-0 items-center gap-1.5">
      <DropdownMenu.Root>
        <DropdownMenu.Trigger
          class="flex h-8 w-[128px] shrink-0 items-center justify-between gap-2 rounded-md border border-line bg-surface pl-2.5 pr-2 text-[12px] text-foreground outline-none transition-colors hover:border-line-strong focus-visible:border-line-strong focus-visible:ring-2 focus-visible:ring-ring/25"
          aria-label="主题色"
        >
          <span class="flex min-w-0 items-center gap-2">
            <span
              class="size-3.5 shrink-0 rounded-[3px] ring-1 ring-inset ring-line/60"
              style={`background: hsl(${props.value})`}
            ></span>
            <span class="truncate">{currentName()}</span>
          </span>
          <ChevronDown class="size-3.5 shrink-0 text-muted-foreground/70" strokeWidth={1.9} />
        </DropdownMenu.Trigger>

        <DropdownMenu.Content class="min-w-[128px]">
          <For each={PRIMARY_COLORS}>
            {(color) => (
              <DropdownMenu.Item
                class="justify-start gap-2 px-2"
                onSelect={() => props.onchange(color.value)}
              >
                <span
                  class="size-3.5 shrink-0 rounded-[3px] ring-1 ring-inset ring-line/60"
                  style={`background: hsl(${color.value})`}
                ></span>
                <span>{color.name}</span>
                {color.value === props.value && (
                  <Check class="ml-auto size-3.5 shrink-0 text-primary" strokeWidth={2.6} />
                )}
              </DropdownMenu.Item>
            )}
          </For>
        </DropdownMenu.Content>
      </DropdownMenu.Root>

      <Tooltip label="自定义颜色" class="shrink-0">
        <button
          type="button"
          class="grid size-8 shrink-0 place-items-center rounded-md border border-line bg-surface text-muted-foreground/80 outline-none transition-colors hover:border-line-strong hover:text-foreground focus-visible:border-line-strong focus-visible:ring-2 focus-visible:ring-ring/25"
          aria-label="自定义颜色"
          onClick={props.oncustom}
        >
          <Palette class="size-[15px]" strokeWidth={1.9} />
        </button>
      </Tooltip>
    </div>
  )
}
