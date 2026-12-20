import { createSignal } from 'solid-js'
import { rememberUsage, usage } from '$lib/stores/usage.svelte'

const [collapsed, setCollapsed] = createSignal(false)

export const sidebar = {
  get collapsed(): boolean {
    return collapsed()
  },
  toggle(): void {
    const next = !collapsed()
    setCollapsed(next)
    rememberUsage({ sidebarCollapsed: next })
  },
  restore(): void {
    setCollapsed(usage.sidebarCollapsed)
  }
}
