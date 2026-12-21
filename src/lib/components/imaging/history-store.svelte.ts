import { createSignal } from 'solid-js'
import { HISTORY_LIMIT, dropHistory, listHistory, saveHistory, type HistoryItem } from './history'

class HistoryStore {
  private readonly itemsState = createSignal<readonly HistoryItem[]>([])
  private started = false
  private readonly dropping = new Set<string>()

  get items(): readonly HistoryItem[] {
    return this.itemsState[0]()
  }

  set items(value: readonly HistoryItem[]) {
    this.itemsState[1](value)
  }

  async boot(): Promise<void> {
    if (this.started) return
    this.started = true
    await this.reload()
  }

  async reload(): Promise<void> {
    try {
      this.items = await listHistory()
    } catch {
      this.items = []
    }
  }

  async drop(id: string): Promise<void> {
    if (this.dropping.has(id)) return
    this.dropping.add(id)
    try {
      await dropHistory(id)
      await this.reload()
    } finally {
      this.dropping.delete(id)
    }
  }

  async save(input: Parameters<typeof saveHistory>[0]): Promise<void> {
    this.items = await saveHistory(input)
  }

  get full(): boolean {
    return this.items.length >= HISTORY_LIMIT
  }

  reset(): void {
    this.started = false
    this.items = []
  }
}

export const historyStore = new HistoryStore()
