import { Minus, Square, X } from 'lucide-solid'
import { bridge } from '$lib/bridge'
import { WindowControlButton } from './WindowControlButton'

export function WindowControls() {
  let maximizeBusy = false
  const minimize = (): void => bridge.window.minimize()
  const toggleMaximize = async (): Promise<void> => {
    if (maximizeBusy) return
    maximizeBusy = true
    try {
      await bridge.window.toggleMaximize()
    } finally {
      window.setTimeout(() => {
        maximizeBusy = false
      }, 180)
    }
  }
  const close = (): void => bridge.window.close()

  return (
    <div class="flex items-center gap-0.5">
      <WindowControlButton label="最小化" onClick={minimize}>
        <Minus class="size-[18px]" strokeWidth={2} />
      </WindowControlButton>
      <WindowControlButton label="最大化/还原" onClick={() => void toggleMaximize()}>
        <Square class="size-[18px]" strokeWidth={2} />
      </WindowControlButton>
      <WindowControlButton label="关闭" tone="danger" onClick={close}>
        <X class="size-[18px]" strokeWidth={2} />
      </WindowControlButton>
    </div>
  )
}
