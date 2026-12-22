import { DropdownMenu as KDropdownMenu } from '@kobalte/core/dropdown-menu'
import { Check, ChevronRight, type LucideIcon } from 'lucide-solid'
import { Show, splitProps, type ComponentProps } from 'solid-js'
import { cn } from '$lib/utils/cn'

const contentClass =
  'z-[75] min-w-44 overflow-hidden rounded-[4px] border border-line bg-popover p-1.5 text-popover-foreground shadow-floating outline-none'

const itemClass =
  'relative flex h-8 cursor-default select-none items-center gap-2 rounded-[4px] px-2.5 text-left text-[14px] leading-5 text-foreground outline-none transition-colors data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground'

function Trigger(props: ComponentProps<typeof KDropdownMenu.Trigger>) {
  return <KDropdownMenu.Trigger {...props} />
}

function Content(props: ComponentProps<typeof KDropdownMenu.Content> & { align?: 'start' | 'center' | 'end' }) {
  const [local, others] = splitProps(props, ['class', 'align'])
  return (
    <KDropdownMenu.Portal>
      <KDropdownMenu.Content
        data-slot="dropdown-content"
        gutter={4}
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
      class={cn(
        itemClass,
        local.variant === 'destructive' && 'text-destructive data-[highlighted]:bg-destructive/10 data-[highlighted]:text-destructive',
        local.class
      )}
    />
  )
}

function CheckboxItem(
  props: ComponentProps<typeof KDropdownMenu.CheckboxItem> & {
    onCheckedChange?: (checked: boolean) => void
    checkedIcon?: LucideIcon
  }
) {
  const [local, others] = splitProps(props, [
    'class',
    'onCheckedChange',
    'onSelect',
    'onClick',
    'children',
    'checkedIcon'
  ])
  let selected = false
  const select = () => {
    if (selected) return
    selected = true
    local.onSelect?.()
    setTimeout(() => {
      selected = false
    }, 0)
  }
  return (
    <KDropdownMenu.CheckboxItem
      {...others}
      onSelect={select}
      onClick={(event) => {
        const handler = local.onClick as ((target: MouseEvent) => void) | undefined
        handler?.(event)
        select()
      }}
      onChange={(checked) => local.onCheckedChange?.(checked)}
      class={cn(itemClass, 'group gap-3 data-[checked]:text-foreground', local.class)}
    >
      <span class="min-w-0 flex-1 truncate text-left">{local.children}</span>
      <KDropdownMenu.ItemIndicator
        as="span"
        class="grid size-[18px] shrink-0 place-items-center text-foreground"
      >
        <Show
          when={local.checkedIcon}
          fallback={<Check class="size-[18px]" strokeWidth={2.2} />}
        >
          {(icon) => {
            const Icon = icon()
            return <Icon class="size-[18px]" strokeWidth={1.9} />
          }}
        </Show>
      </KDropdownMenu.ItemIndicator>
    </KDropdownMenu.CheckboxItem>
  )
}

function SubContent(props: ComponentProps<typeof KDropdownMenu.SubContent>) {
  const [local, others] = splitProps(props, ['class'])
  return (
    <KDropdownMenu.Portal>
      <KDropdownMenu.SubContent
        data-slot="dropdown-sub-content"
        {...others}
        class={cn(contentClass, 'min-h-8', local.class)}
      />
    </KDropdownMenu.Portal>
  )
}

function SubTrigger(props: ComponentProps<typeof KDropdownMenu.SubTrigger>) {
  const [local, others] = splitProps(props, ['class', 'children'])
  return (
    <KDropdownMenu.SubTrigger
      {...others}
      class={cn(
        itemClass,
        'justify-between gap-4 data-[expanded]:bg-accent data-[expanded]:text-accent-foreground',
        local.class
      )}
    >
      {local.children}
      <ChevronRight class="size-[18px] shrink-0" strokeWidth={1.9} />
    </KDropdownMenu.SubTrigger>
  )
}

export const DropdownMenu = {
  Root: KDropdownMenu,
  Trigger,
  Content,
  Item,
  CheckboxItem,
  Group: KDropdownMenu.Group,
  Sub: KDropdownMenu.Sub,
  SubTrigger,
  SubContent,
  Separator: (props: ComponentProps<typeof KDropdownMenu.Separator>) => (
    <KDropdownMenu.Separator {...props} class={cn('-mx-1 my-1 h-px bg-line', props.class)} />
  )
}
