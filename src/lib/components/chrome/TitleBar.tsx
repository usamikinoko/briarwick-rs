import { startWindowDrag } from '$lib/bridge'
import { BrandMark } from '$lib/components/brand/BrandMark'
import { MenuBar } from './MenuBar'
import { WindowControls } from './WindowControls'

const INTERACTIVE = 'button,a,input,select,textarea,[role="menu"],[data-no-drag]'

export function TitleBar() {
  const onMouseDown = (event: MouseEvent) => {
    if (event.button !== 0) return
    const target = event.target as HTMLElement | null
    if (target?.closest(INTERACTIVE)) return
    startWindowDrag()
  }

  return (
    <header
      class="titlebar bw-bar-in relative z-chrome flex h-8 shrink-0 select-none items-center border-b border-line"
      onMouseDown={onMouseDown}
    >
      <BrandMark />
      <span class="titlebar__divider" aria-hidden="true" />
      <MenuBar />
      <div class="flex-1" aria-hidden="true" />
      <WindowControls />
    </header>
  )
}
