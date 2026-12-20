import { createSignal } from 'solid-js'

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
  readonly id: number
  readonly title: string
  readonly description: string
  readonly tone: MessageTone
  readonly duration: number
  readonly progress: number | null
  readonly timing: boolean
  readonly elapsed: number
  readonly leaving: boolean
}

const MAX_VISIBLE = 4
const DEFAULT_DURATION = 4000
const TICK_MS = 200
const EXIT_MS = 200

const [items, setItems] = createSignal<MessageItem[]>([])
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

function patch(id: number, next: Partial<MessageItem>): void {
  setItems((list) => list.map((item) => (item.id === id ? { ...item, ...next } : item)))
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
  get items(): MessageItem[] {
    return items()
  },
  get count(): number {
    return items().length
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
  const oldest = items().find((entry) => !entry.leaving)
  if (items().length >= MAX_VISIBLE && oldest) dismissMessage(oldest.id)
  setItems((list) => [...list, item])
  schedule(id, duration)
  if (item.timing) startTicker(id, Date.now())
  return id
}

export function updateMessage(id: number, next: Partial<MessageInput>): void {
  const current = items().find((item) => item.id === id)
  if (!current) return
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
  const item = items().find((entry) => entry.id === id)
  if (!item || item.leaving) return
  clearTimer(id)
  clearTicker(id)
  setItems((list) => list.map((entry) => (entry.id === id ? { ...entry, leaving: true } : entry)))
  setTimeout(() => setItems((list) => list.filter((entry) => entry.id !== id)), EXIT_MS)
}
