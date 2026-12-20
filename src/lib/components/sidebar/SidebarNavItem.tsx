import { LoaderCircle, Power, PowerOff } from 'lucide-solid'
import { Show } from 'solid-js'
import type { NavItem } from '$lib/routes/nav'
import { prefetchPage } from '$lib/routes/PageHost'
import { Tooltip } from '$lib/components/ui/tooltip'
import { contextMenu, type ContextMenuEntry } from '$lib/stores/context-menu.svelte'
import {
  isPowerModule,
  modules,
  toggleModulePower,
  type ModuleSignal
} from '$lib/stores/modules.svelte'
import { sidebar } from '$lib/stores/sidebar.svelte'
import { cn } from '$lib/utils/cn'

const SIGNAL_LABEL: Record<ModuleSignal, string> = {
  active: '活跃中',
  starting: '正在开启',
  closing: '正在关闭',
  closed: '已关闭'
}

export function SidebarNavItem(props: { item: NavItem; active: boolean; onClick: () => void }) {
  const Icon = () => props.item.icon
  const moduleId = () => (isPowerModule(props.item.id) ? props.item.id : null)
  const signal = (): ModuleSignal => {
    const id = moduleId()
    return id ? modules.signal(id) : 'active'
  }
  const open = () => signal() === 'active'
  const busy = () => signal() === 'starting' || signal() === 'closing'

  const toggle = (): void => {
    const id = moduleId()
    if (id) void toggleModulePower(id)
  }

  const openMenu = (event: MouseEvent): void => {
    const id = moduleId()
    if (!id) return
    event.preventDefault()
    event.stopPropagation()
    if (busy()) {
      contextMenu.show(event, [
        {
          label: signal() === 'starting' ? '正在开启' : '正在关闭',
          icon: LoaderCircle,
          disabled: true,
          onSelect: () => undefined
        }
      ])
      return
    }
    const entries: ContextMenuEntry[] = open()
      ? [{ label: '关闭', icon: PowerOff, onSelect: toggle }]
      : [{ label: '开启', icon: Power, onSelect: toggle }]
    contextMenu.show(event, entries)
  }

  const fullLabel = () => {
    if (!sidebar.collapsed) return ''
    const id = moduleId()
    return id ? `${props.item.label} · ${SIGNAL_LABEL[signal()]}` : props.item.label
  }

  return (
    <Tooltip label={fullLabel()}>
      <button
        type="button"
        class={cn(
          'relative flex h-8 w-full items-center gap-2.5 rounded-lg text-[12.5px] outline-none transition-colors',
          'focus-visible:ring-2 focus-visible:ring-ring/50',
          sidebar.collapsed ? 'justify-center px-0' : 'px-2.5',
          open()
            ? props.active
              ? 'bg-primary/10 font-medium text-primary'
              : 'text-muted-foreground hover:bg-foreground/[0.05] hover:text-foreground'
            : 'cursor-default text-muted-foreground/40'
        )}
        aria-label={props.item.label}
        aria-current={open() && props.active ? 'page' : undefined}
        aria-disabled={!open()}
        tabindex={open() ? 0 : -1}
        onPointerEnter={() => open() && prefetchPage(props.item.id)}
        onFocus={() => open() && prefetchPage(props.item.id)}
        onClick={() => open() && props.onClick()}
        onContextMenu={moduleId() ? openMenu : undefined}
      >
        <Show when={props.item.icon}>{(icon) => {
          const I = icon()
          return <I class="size-[15px] shrink-0" strokeWidth={1.9} />
        }}</Show>
        {!sidebar.collapsed && <span class="min-w-0 flex-1 truncate text-left">{props.item.label}</span>}
      </button>
    </Tooltip>
  )
}
