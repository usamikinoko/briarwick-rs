import { createSignal } from 'solid-js'
import { bridge } from '$lib/bridge'

const SAMPLE_INTERVAL_MS = 2000
const [bytes, setBytes] = createSignal(0)

export const memoryMeter = {
  get bytes(): number {
    return bytes()
  }
}

export function bindMemoryMeter(intervalMs: number = SAMPLE_INTERVAL_MS): () => void {
  let timer: ReturnType<typeof setInterval> | null = null
  const sample = async (): Promise<void> => {
    try {
      const snapshot = await bridge.system.readMemory()
      setBytes(snapshot.bytes)
    } catch {
      // ignore single failure
    }
  }
  const start = (): void => {
    if (timer) return
    void sample()
    timer = setInterval(() => void sample(), intervalMs)
  }
  const stop = (): void => {
    if (!timer) return
    clearInterval(timer)
    timer = null
  }
  const onVisibility = (): void => {
    if (document.hidden) stop()
    else start()
  }
  start()
  document.addEventListener('visibilitychange', onVisibility)
  return () => {
    stop()
    document.removeEventListener('visibilitychange', onVisibility)
  }
}
