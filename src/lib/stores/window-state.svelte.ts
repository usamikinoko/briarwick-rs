import { createSignal } from 'solid-js'
import type { WindowState } from '@ipc/contract'
import { bridge } from '$lib/bridge'

const [fullscreen, setFullscreen] = createSignal(true)

function apply(state: WindowState): void {
  setFullscreen(state.fullscreen)
}

export const windowState = {
  get fullscreen(): boolean {
    return fullscreen()
  },
  toggleFullscreen: async (): Promise<void> => {
    apply(await bridge.window.toggleFullscreen())
  }
}

export function bindWindowState(): () => void {
  const unsubscribe = bridge.window.onStateChange(apply)
  void bridge.window.getState().then(apply)
  return unsubscribe
}
