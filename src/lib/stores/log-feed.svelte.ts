import { createSignal } from 'solid-js'
import type { LogEntry, LogLevel } from '@ipc/contract'
import { bridge } from '$lib/bridge'

const RENDER_LIMIT = 3000

export type LogFeedStatus = 'idle' | 'loading' | 'ready' | 'error'

const [entries, setEntries] = createSignal<LogEntry[]>([])
const [status, setStatus] = createSignal<LogFeedStatus>('idle')
const [activeLevels, setActiveLevels] = createSignal<ReadonlySet<LogLevel>>(new Set())

function mergeBySeq(first: readonly LogEntry[], second: readonly LogEntry[]): LogEntry[] {
  const unique = new Map<number, LogEntry>()
  ;[...first, ...second].forEach((entry) => unique.set(entry.seq, entry))
  return [...unique.values()].sort((left, right) => left.seq - right.seq)
}

function trim(list: LogEntry[]): LogEntry[] {
  return list.length > RENDER_LIMIT ? list.slice(-RENDER_LIMIT) : list
}

let queued: LogEntry[] = []
let flushing = false

function enqueue(entry: LogEntry): void {
  queued.push(entry)
  if (flushing) return
  flushing = true
  queueMicrotask(() => {
    flushing = false
    if (queued.length === 0) return
    const batch = queued
    queued = []
    setEntries((list) => trim([...list, ...batch]))
  })
}

export const logFeed = {
  get entries(): readonly LogEntry[] {
    return entries()
  },
  get status(): LogFeedStatus {
    return status()
  },
  get activeLevels(): ReadonlySet<LogLevel> {
    return activeLevels()
  },
  get visible(): readonly LogEntry[] {
    const levels = activeLevels()
    const list = entries()
    return levels.size === 0 ? list : list.filter((entry) => levels.has(entry.level))
  }
}

export function toggleLevel(level: LogLevel): void {
  setActiveLevels((current) => {
    const next = new Set(current)
    if (next.has(level)) next.delete(level)
    else next.add(level)
    return next
  })
}

export function bindLogFeed(): () => void {
  let disposed = false
  setStatus('loading')
  const release = bridge.logs.onEntry((entry) => {
    if (disposed) return
    enqueue(entry)
  })
  void bridge.logs
    .read()
    .then((snapshot) => {
      if (disposed) return
      setEntries((list) => trim(mergeBySeq(snapshot, list)))
      setStatus('ready')
    })
    .catch(() => {
      if (!disposed) setStatus('error')
    })
  return () => {
    disposed = true
    release()
  }
}
