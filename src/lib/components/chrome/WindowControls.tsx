import { Minus, Square, X } from 'lucide-solid'
import { bridge } from '$lib/bridge'
import { WindowControlButton } from './WindowControlButton'

export function WindowControls() {
  const minimize = (): void => bridge.window.minimize()
  const toggleMaximize = (): void => void bridge.window.toggleMaximize()
  const close = (): void => bridge.window.close()

  return (
    <div class="flex items-center gap-0.5">
      <WindowControlButton label="最小化" onClick={minimize}>
        <Minus class="size-4" strokeWidth={2} />
      </WindowControlButton>
      <WindowControlButton label="最大化/还原" onClick={toggleMaximize}>
        <Square class="size-4" strokeWidth={2} />
      </WindowControlButton>
      <WindowControlButton label="关闭" tone="danger" onClick={close}>
        <X class="size-4" strokeWidth={2} />
      </WindowControlButton>
    </div>
  )
}
