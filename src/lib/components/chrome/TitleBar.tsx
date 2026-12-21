import { bridge, startWindowDrag } from '$lib/bridge'
import { MenuBar } from './MenuBar'
import { SidebarToggle } from './SidebarToggle'
import { ViewMenu } from './ViewMenu'
import { WindowControls } from './WindowControls'

const INTERACTIVE =
  'button,input,textarea,select,a,[role="tab"],[role="menuitem"],[contenteditable="true"],[data-no-drag]'

export function TitleBar() {
  const isInteractive = (target: EventTarget | null): boolean =>
    target instanceof Element && Boolean(target.closest(INTERACTIVE))

  const onMouseDown = (event: MouseEvent) => {
    if (event.button !== 0 || event.detail > 1 || isInteractive(event.target)) return
    startWindowDrag()
  }

  let maximizeBusy = false

  const onDoubleClick = async (event: MouseEvent): Promise<void> => {
    if (isInteractive(event.target) || maximizeBusy) return
    maximizeBusy = true
    try {
      await bridge.window.toggleMaximize()
    } finally {
      window.setTimeout(() => {
        maximizeBusy = false
      }, 180)
    }
  }

  return (
    <header
      class="titlebar relative z-chrome flex h-8 shrink-0 select-none items-center justify-between gap-1"
      onMouseDown={onMouseDown}
      onDblClick={onDoubleClick}
    >
      <div class="flex shrink-0 items-center gap-1 pl-2">
        <MenuBar />
        <ViewMenu />
        <SidebarToggle />
      </div>
      <WindowControls />
    </header>
  )
}
