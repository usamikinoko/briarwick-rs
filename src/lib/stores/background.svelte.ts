import { createSignal } from 'solid-js'

const IDLE_RELEASE_AFTER_MS = 10 * 60 * 1000

const [hidden, setHidden] = createSignal(false)
let idleTimer: ReturnType<typeof setTimeout> | null = null
const hiddenHooks = new Set<() => void>()
const visibleHooks = new Set<() => void>()
const idleHooks = new Set<() => void>()

function cancelIdle(): void {
  if (!idleTimer) return
  clearTimeout(idleTimer)
  idleTimer = null
}

function armIdle(): void {
  cancelIdle()
  idleTimer = setTimeout(() => {
    idleTimer = null
    if (!hidden()) return
    idleHooks.forEach((hook) => hook())
  }, IDLE_RELEASE_AFTER_MS)
}

function sync(): void {
  const next = document.hidden
  if (next === hidden()) return
  setHidden(next)
  if (next) {
    hiddenHooks.forEach((hook) => hook())
    armIdle()
    return
  }
  cancelIdle()
  visibleHooks.forEach((hook) => hook())
}

export const background = {
  get hidden(): boolean {
    return hidden()
  },
  onHidden(hook: () => void): () => void {
    hiddenHooks.add(hook)
    return () => hiddenHooks.delete(hook)
  },
  onVisible(hook: () => void): () => void {
    visibleHooks.add(hook)
    return () => visibleHooks.delete(hook)
  },
  onIdle(hook: () => void): () => void {
    idleHooks.add(hook)
    return () => idleHooks.delete(hook)
  }
}

export function bindBackgroundPolicy(): () => void {
  const enterHidden = (): void => {
    setHidden(true)
    hiddenHooks.forEach((hook) => hook())
    armIdle()
  }
  document.addEventListener('visibilitychange', sync)
  if (document.hidden) enterHidden()
  return () => {
    document.removeEventListener('visibilitychange', sync)
    cancelIdle()
  }
}
