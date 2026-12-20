import { createSignal } from 'solid-js'
import {
  POWER_MODULE_IDS,
  type ModulePowerEvent,
  type ModulePowerState,
  type PowerModuleId
} from '@ipc/contract'
import { bridge } from '$lib/bridge'
import { pushMessage } from '$lib/stores/message.svelte'

export type ModuleSignal = 'active' | 'starting' | 'closing' | 'closed'

const OFF: ModulePowerState = { running: false, since: 0 }
const cleanups = new Map<PowerModuleId, () => void>()

function emptyStates(): Record<PowerModuleId, ModulePowerState> {
  const states = {} as Record<PowerModuleId, ModulePowerState>
  for (const id of POWER_MODULE_IDS) states[id] = OFF
  return states
}

function emptyTargets(): Record<PowerModuleId, boolean | null> {
  const targets = {} as Record<PowerModuleId, boolean | null>
  for (const id of POWER_MODULE_IDS) targets[id] = null
  return targets
}

const [states, setStates] = createSignal<Record<PowerModuleId, ModulePowerState>>(emptyStates())
const [targets, setTargets] = createSignal<Record<PowerModuleId, boolean | null>>(emptyTargets())

export function setModuleCleanup(id: PowerModuleId, cleanup: () => void): void {
  cleanups.set(id, cleanup)
}

export function isPowerModule(id: string): id is PowerModuleId {
  return (POWER_MODULE_IDS as readonly string[]).includes(id)
}

function apply(id: PowerModuleId, next: ModulePowerState): void {
  const wasRunning = states()[id].running
  setStates((current) => ({ ...current, [id]: next }))
  if (wasRunning && !next.running) cleanups.get(id)?.()
}

export function moduleSignal(id: PowerModuleId): ModuleSignal {
  const target = targets()[id]
  if (target !== null) return target ? 'starting' : 'closing'
  return states()[id].running ? 'active' : 'closed'
}

export function moduleRunning(id: PowerModuleId): boolean {
  return states()[id].running
}

export async function syncModulePower(): Promise<void> {
  await Promise.all(
    POWER_MODULE_IDS.map(async (id) => {
      try {
        apply(id, await bridge.modules.status(id))
      } catch {
        apply(id, OFF)
      }
    })
  )
}

export function bindModulePower(): () => void {
  return bridge.modules.onPowerChange((event: ModulePowerEvent) => apply(event.id, event.state))
}

export async function toggleModulePower(id: PowerModuleId): Promise<void> {
  if (targets()[id] !== null) return
  const target = !states()[id].running
  setTargets((current) => ({ ...current, [id]: target }))
  try {
    apply(id, await bridge.modules.setPower(id, target))
  } catch {
    pushMessage({ title: '模块切换失败', description: '稍后重试', tone: 'error' })
  } finally {
    setTargets((current) => ({ ...current, [id]: null }))
  }
}

export const modules = {
  running: moduleRunning,
  signal: moduleSignal,
  toggle: toggleModulePower
}
