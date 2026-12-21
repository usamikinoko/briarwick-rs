import { createSignal } from 'solid-js'
import type {
  PastebinDraft,
  PastebinEntry,
  PastebinErrorCode,
  PastebinPatch
} from '@ipc/contract'
import { bridge } from '$lib/bridge'
import { pushMessage } from '$lib/stores/message.svelte'

export type PastebinStatus = 'idle' | 'loading' | 'ready' | 'error'

const NOTICE_MS = 2600

const [entries, setEntries] = createSignal<readonly PastebinEntry[]>([])
const [status, setStatus] = createSignal<PastebinStatus>('idle')
const [activeId, setActiveId] = createSignal<string | null>(null)
const [query, setQuery] = createSignal('')

function ordered(list: readonly PastebinEntry[]): readonly PastebinEntry[] {
  return [...list].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
    return b.createdAt - a.createdAt
  })
}

function failureText(code: PastebinErrorCode): string {
  if (code === 'empty') return '内容不能为空'
  if (code === 'too-large') return '内容过长（单条上限 512KB，仓库上限 24MB）'
  if (code === 'missing') return '该条目已不存在'
  return '保存失败，稍后重试'
}

function flash(title: string, tone: 'success' | 'error' = 'success'): void {
  pushMessage({ title, tone, duration: NOTICE_MS })
}

export const pastebin = {
  get entries(): readonly PastebinEntry[] {
    return entries()
  },
  get status(): PastebinStatus {
    return status()
  },
  get activeId(): string | null {
    return activeId()
  },
  get query(): string {
    return query()
  },
  get total(): number {
    return entries().length
  },
  get ordered(): readonly PastebinEntry[] {
    return ordered(entries())
  },
  get filtered(): readonly PastebinEntry[] {
    const keyword = query().trim().toLowerCase()
    const list = ordered(entries())
    if (!keyword) return list
    return list.filter(
      (entry) =>
        entry.title.toLowerCase().includes(keyword) || entry.content.toLowerCase().includes(keyword)
    )
  },
  get active(): PastebinEntry | null {
    return entries().find((entry) => entry.id === activeId()) ?? null
  }
}

export function setPastebinQuery(value: string): void {
  setQuery(value)
}

export function selectPastebin(id: string | null): void {
  setActiveId(id)
}

export async function loadPastebin(): Promise<void> {
  if (status() === 'loading') return
  setStatus('loading')
  try {
    const list = await bridge.pastebin.list()
    setEntries(list)
    setStatus('ready')
    if (activeId() && !list.some((entry) => entry.id === activeId())) setActiveId(null)
    if (!activeId()) setActiveId(ordered(list)[0]?.id ?? null)
  } catch {
    setStatus('error')
  }
}

let creating = false
const updating = new Set<string>()
const deleting = new Set<string>()

export async function createPastebin(draft: PastebinDraft): Promise<PastebinEntry | null> {
  if (creating) return null
  creating = true
  try {
    const result = await bridge.pastebin.create(draft)
    if (!result.ok) {
      flash(failureText(result.code), 'error')
      return null
    }
    setEntries((list) => [result.entry, ...list])
    setActiveId(result.entry.id)
    flash('已保存到剪贴板库')
    return result.entry
  } catch {
    flash('保存失败，稍后重试', 'error')
    return null
  } finally {
    creating = false
  }
}

export async function updatePastebin(
  id: string,
  patch: PastebinPatch,
  silent = false
): Promise<boolean> {
  if (updating.has(id)) return false
  updating.add(id)
  try {
    const result = await bridge.pastebin.update(id, patch)
    if (!result.ok) {
      flash(failureText(result.code), 'error')
      return false
    }
    setEntries((list) => list.map((entry) => (entry.id === id ? result.entry : entry)))
    if (!silent) flash('已保存')
    return true
  } catch {
    flash('保存失败，稍后重试', 'error')
    return false
  } finally {
    updating.delete(id)
  }
}

export async function deletePastebin(id: string): Promise<boolean> {
  if (deleting.has(id)) return false
  deleting.add(id)
  try {
    const result = await bridge.pastebin.remove(id)
    if (!result.ok) {
      flash(failureText(result.code), 'error')
      return false
    }
    setEntries((list) => {
      const next = list.filter((entry) => entry.id !== id)
      if (activeId() === id) setActiveId(ordered(next)[0]?.id ?? null)
      return next
    })
    flash('已删除')
    return true
  } catch {
    flash('删除失败，稍后重试', 'error')
    return false
  } finally {
    deleting.delete(id)
  }
}

export async function togglePastebinPin(entry: PastebinEntry): Promise<void> {
  await updatePastebin(entry.id, { pinned: !entry.pinned }, true)
}

export async function copyPastebinText(text: string, label = '已复制到剪贴板'): Promise<void> {
  try {
    await bridge.pastebin.copy(text)
    flash(label)
  } catch {
    flash('复制失败，剪贴板可能被占用', 'error')
  }
}
