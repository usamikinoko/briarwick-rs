import { Maximize2, Minimize2, Minus, X } from 'lucide-solid'
import { bridge } from '$lib/bridge'
import { windowState } from '$lib/stores/window-state.svelte'
import { WindowControlButton } from './WindowControlButton'

export function WindowControls() {
  const minimize = (): void => bridge.window.minimize()
  const close = (): void => bridge.window.close()
  const toggleFullscreen = (): void => void windowState.toggleFullscreen()

  return (
    <div class="flex items-center gap-1 pr-1">
      <WindowControlButton label="最小化窗口" onClick={minimize}>
        <Minus class="size-4" strokeWidth={2} />
      </WindowControlButton>
      <WindowControlButton
        label={windowState.fullscreen ? '退出全屏' : '进入全屏'}
        onClick={toggleFullscreen}
      >
        {windowState.fullscreen ? (
          <Minimize2 class="size-4" strokeWidth={2} />
        ) : (
          <Maximize2 class="size-4" strokeWidth={2} />
        )}
      </WindowControlButton>
      <WindowControlButton label="关闭窗口" variant="close" onClick={close}>
        <X class="size-4" strokeWidth={2} />
      </WindowControlButton>
    </div>
  )
}
