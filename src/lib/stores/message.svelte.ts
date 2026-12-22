import { createStore } from 'solid-js/store'

export type MessageTone = 'info' | 'success' | 'error'

export interface MessageInput {
  readonly title: string
  readonly description?: string
  readonly tone?: MessageTone
  readonly duration?: number
  readonly progress?: number | null
  readonly timing?: boolean
}

export interface MessageItem {
  id: number
  title: string
  description: string
  tone: MessageTone
  duration: number
  progress: number | null
  timing: boolean
  elapsed: number
  leaving: boolean
}

interface MessageState {
  items: MessageItem[]
}

const MAX_VISIBLE = 4
const DEFAULT_DURATION = 4000
const TICK_MS = 100
const EXIT_MS = 200

const [state, setState] = createStore<MessageState>({ items: [] })
let sequence = 0
const timers = new Map<number, ReturnType<typeof setTimeout>>()
const tickers = new Map<number, ReturnType<typeof setInterval>>()

function clearTimer(id: number): void {
  const timer = timers.get(id)
  if (timer) clearTimeout(timer)
  timers.delete(id)
}

function clearTicker(id: number): void {
  const ticker = tickers.get(id)
  if (ticker) clearInterval(ticker)
  tickers.delete(id)
}

function indexOf(id: number): number {
  return state.items.findIndex((item) => item.id === id)
}

function patch(id: number, next: Partial<MessageItem>): void {
  const index = indexOf(id)
  if (index < 0) return
  setState('items', index, next)
}

function schedule(id: number, duration: number): void {
  clearTimer(id)
  if (duration <= 0) return
  timers.set(id, setTimeout(() => dismissMessage(id), duration))
}

function startTicker(id: number, since: number): void {
  clearTicker(id)
  tickers.set(
    id,
    setInterval(() => patch(id, { elapsed: Date.now() - since }), TICK_MS)
  )
}

export const messages = {
  get items(): readonly MessageItem[] {
    return state.items
  },
  get count(): number {
    return state.items.length
  }
}

export function pushMessage(input: MessageInput): number {
  sequence += 1
  const id = sequence
  const duration = input.duration ?? DEFAULT_DURATION
  const item: MessageItem = {
    id,
    title: input.title,
    description: input.description ?? '',
    tone: input.tone ?? 'info',
    duration,
    progress: input.progress ?? null,
    timing: input.timing ?? false,
    elapsed: 0,
    leaving: false
  }
  const oldest = state.items.find((entry) => !entry.leaving)
  if (state.items.length >= MAX_VISIBLE && oldest) dismissMessage(oldest.id)
  setState('items', [...state.items, item])
  schedule(id, duration)
  if (item.timing) startTicker(id, Date.now())
  return id
}

export function updateMessage(id: number, next: Partial<MessageInput>): void {
  const index = indexOf(id)
  if (index < 0) return
  const current = state.items[index]
  patch(id, {
    ...(next.title !== undefined ? { title: next.title } : {}),
    ...(next.description !== undefined ? { description: next.description } : {}),
    ...(next.tone !== undefined ? { tone: next.tone } : {}),
    ...(next.progress !== undefined ? { progress: next.progress } : {}),
    ...(next.timing !== undefined ? { timing: next.timing } : {})
  })
  if (next.timing === false) clearTicker(id)
  if (next.timing === true && !tickers.has(id)) startTicker(id, Date.now() - current.elapsed)
  if (next.duration !== undefined) {
    patch(id, { duration: next.duration })
    schedule(id, next.duration)
  }
}

export function dismissMessage(id: number): void {
  const index = indexOf(id)
  if (index < 0) return
  const item = state.items[index]
  if (item.leaving) return
  clearTimer(id)
  clearTicker(id)
  setState('items', index, 'leaving', true)
  setTimeout(() => {
    const current = indexOf(id)
    if (current < 0) return
    setState('items', [
      ...state.items.slice(0, current),
      ...state.items.slice(current + 1)
    ])
  }, EXIT_MS)
}
