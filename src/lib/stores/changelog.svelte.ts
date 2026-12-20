import { createSignal } from 'solid-js'
import type { ChangelogDay } from '@ipc/contract'
import { bridge } from '$lib/bridge'

export type ChangelogStatus = 'idle' | 'loading' | 'ready' | 'error'

const PAGE = 50
const [days, setDays] = createSignal<readonly ChangelogDay[]>([])
const [status, setStatus] = createSignal<ChangelogStatus>('idle')
const [shown, setShown] = createSignal(PAGE)

function slice(items: readonly ChangelogDay[], limit: number): ChangelogDay[] {
  const out: ChangelogDay[] = []
  let left = limit
  for (const day of items) {
    if (left <= 0) break
    const visible = day.items.slice(0, left)
    out.push({ date: day.date, items: visible })
    left -= visible.length
  }
  return out
}

const total = (): number => days().reduce((count, day) => count + day.items.length, 0)
const visibleDays = (): readonly ChangelogDay[] => slice(days(), shown())

export const changelog = {
  get days(): readonly ChangelogDay[] {
    return visibleDays()
  },
  get status(): ChangelogStatus {
    return status()
  },
  get total(): number {
    return total()
  },
  get hasMore(): boolean {
    return shown() < total()
  }
}

export function loadMore(): void {
  setShown((value) => value + PAGE)
}

export async function loadChangelog(): Promise<void> {
  if (status() === 'loading') return
  setStatus('loading')
  setShown(PAGE)
  try {
    setDays(await bridge.app.getChangelog())
    setStatus('ready')
  } catch {
    setStatus('error')
  }
}
