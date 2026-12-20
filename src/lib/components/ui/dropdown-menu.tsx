import { DropdownMenu as KDropdownMenu } from '@kobalte/core/dropdown-menu'
import { splitProps, type ComponentProps, type JSX } from 'solid-js'
import { cn } from '$lib/utils/cn'

const contentClass =
  'z-[75] min-w-[148px] overflow-hidden rounded-xl border border-line bg-popover p-1.5 text-popover-foreground shadow-xl shadow-black/10 outline-none'

const itemClass =
  'relative flex h-7 cursor-default select-none items-center gap-2 rounded-lg px-2 text-left text-[12.5px] text-foreground outline-none transition-colors data-[disabled]:pointer-events-none data-[disabled]:opacity-45 data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground'

function Trigger(props: ComponentProps<typeof KDropdownMenu.Trigger>) {
  return <KDropdownMenu.Trigger {...props} />
}

function Content(props: ComponentProps<typeof KDropdownMenu.Content> & { align?: 'start' | 'center' | 'end' }) {
  const [local, others] = splitProps(props, ['class', 'align'])
  return (
    <KDropdownMenu.Portal>
      <KDropdownMenu.Content
        data-slot="dropdown-content"
        gutter={5}
        placement={local.align === 'end' ? 'bottom-end' : local.align === 'start' ? 'bottom-start' : 'bottom'}
        {...others}
        class={cn(contentClass, local.class)}
      />
    </KDropdownMenu.Portal>
  )
}

function Item(props: ComponentProps<typeof KDropdownMenu.Item> & { variant?: 'default' | 'destructive' }) {
  const [local, others] = splitProps(props, ['class', 'variant'])
  return (
    <KDropdownMenu.Item
      {...others}
      class={cn(itemClass, local.variant === 'destructive' && 'text-destructive data-[highlighted]:bg-destructive/10 data-[highlighted]:text-destructive', local.class)}
    />
  )
}

function CheckboxItem(
  props: ComponentProps<typeof KDropdownMenu.CheckboxItem> & {
    onCheckedChange?: (checked: boolean) => void
  }
) {
  const [local, others] = splitProps(props, ['class', 'onCheckedChange', 'children'])
  return (
    <KDropdownMenu.CheckboxItem
      {...others}
      onChange={(checked) => local.onCheckedChange?.(checked)}
      class={cn(itemClass, 'data-[checked]:text-foreground', local.class)}
    >
      <span class="grid size-3.5 shrink-0 place-items-center rounded-[4px] border border-line-strong text-primary">
        <KDropdownMenu.ItemIndicator>
          <svg viewBox="0 0 12 12" class="size-2.5" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M2.5 6.2 5 8.5 9.5 3.7" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </KDropdownMenu.ItemIndicator>
      </span>
      <span class="min-w-0 flex-1 truncate">{local.children}</span>
    </KDropdownMenu.CheckboxItem>
  )
}

export const DropdownMenu = {
  Root: KDropdownMenu,
  Trigger,
  Content,
  Item,
  CheckboxItem,
  Group: KDropdownMenu.Group,
  Separator: (props: ComponentProps<typeof KDropdownMenu.Separator>) => (
    <KDropdownMenu.Separator {...props} class={cn('-mx-1.5 my-1 h-px bg-line', props.class)} />
  )
}
