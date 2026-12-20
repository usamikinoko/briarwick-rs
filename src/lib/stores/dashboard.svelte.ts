import { createSignal } from 'solid-js'
import type { DashboardSummary } from '@ipc/contract'
import { bridge } from '$lib/bridge'
import { pushMessage } from '$lib/stores/message.svelte'

export type DashboardPhase = 'idle' | 'loading' | 'ready' | 'error'

const NOTICE_MS = 3000

const [summary, setSummary] = createSignal<DashboardSummary | null>(null)
const [phase, setPhase] = createSignal<DashboardPhase>('idle')
const [collecting, setCollecting] = createSignal(false)

export const dashboard = {
  get summary(): DashboardSummary | null {
    return summary()
  },
  get phase(): DashboardPhase {
    return phase()
  },
  get collecting(): boolean {
    return collecting()
  }
}

export async function loadDashboard(): Promise<void> {
  if (!summary()) setPhase('loading')
  try {
    setSummary(await bridge.dashboard.summary())
    setPhase('ready')
  } catch {
    setPhase(summary() ? 'ready' : 'error')
  }
}

export async function recollect(): Promise<boolean> {
  if (collecting()) return false
  setCollecting(true)
  try {
    setSummary(await bridge.dashboard.collect())
    setPhase('ready')
    pushMessage({ title: '统计已更新', tone: 'success', duration: NOTICE_MS })
    return true
  } catch {
    pushMessage({ title: '统计失败，检查目录是否可读', tone: 'error', duration: NOTICE_MS })
    return false
  } finally {
    setCollecting(false)
  }
}
