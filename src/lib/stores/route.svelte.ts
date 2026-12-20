import { createSignal } from 'solid-js'
import type { PageId } from '$lib/routes/nav'
import { NAV_ITEMS, SPECIAL_ITEMS } from '$lib/routes/nav'
import { rememberUsage, usage } from '$lib/stores/usage.svelte'

const PAGES = [...NAV_ITEMS, ...SPECIAL_ITEMS].map((item) => item.id)

function isPageId(value: string): value is PageId {
  return (PAGES as string[]).includes(value)
}

const [active, setActive] = createSignal<PageId>('dashboard')

export const route = {
  get active(): PageId {
    return active()
  },
  go(id: PageId): void {
    if (id === active()) return
    setActive(id)
    rememberUsage({ page: id })
  },
  restore(): void {
    if (isPageId(usage.page)) setActive(usage.page)
  }
}
