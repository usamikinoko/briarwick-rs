import { createResource, Show, type Component } from 'solid-js'
import { Dynamic } from 'solid-js/web'
import { LoaderCircle } from 'lucide-solid'
import type { PageId } from '$lib/routes/nav'
import { isPowerModule, moduleRunning } from '$lib/stores/modules.svelte'
import { route } from '$lib/stores/route.svelte'

const loaders: Record<PageId, () => Promise<{ default: Component }>> = {
  workspace: () => import('$lib/pages/WorkspacePage'),
  images: () => import('$lib/pages/ImageManagerPage'),
  imaging: () => import('$lib/pages/ImageEditorPage'),
  models: () => import('$lib/pages/ModelPage'),
  notes: () => import('$lib/pages/NotesPage'),
  journal: () => import('$lib/pages/JournalPage'),
  pastebin: () => import('$lib/pages/PastebinPage'),
  logs: () => import('$lib/pages/LogMonitorPage'),
  settings: () => import('$lib/pages/SettingsPage'),
  dashboard: () => import('$lib/pages/DashboardPage'),
  changelog: () => import('$lib/pages/ChangelogPage')
}

const cache = new Map<PageId, Component>()
const pending = new Map<PageId, Promise<Component>>()

function loadPage(id: PageId): Promise<Component> {
  const loaded = cache.get(id)
  if (loaded) return Promise.resolve(loaded)
  const running = pending.get(id)
  if (running) return running
  const request = loaders[id]()
    .then((module) => {
      const component = module.default
      cache.set(id, component)
      return component
    })
    .finally(() => pending.delete(id))
  pending.set(id, request)
  return request
}

const HEAVY_PAGES: ReadonlySet<PageId> = new Set<PageId>(['models'])
const WARM_PAGES: readonly PageId[] = ['workspace', 'notes', 'images']

export function prefetchPage(id: PageId): void {
  if (HEAVY_PAGES.has(id)) return
  if (isPowerModule(id) && !moduleRunning(id)) return
  void loadPage(id)
}

export function prefetchPages(current: PageId): void {
  const idle = window.requestIdleCallback ?? ((callback: () => void) => window.setTimeout(callback, 600))
  const queue = WARM_PAGES.filter((id) => id !== current && (!isPowerModule(id) || moduleRunning(id)))
  const next = (): void => {
    const id = queue.shift()
    if (!id) return
    void loadPage(id).finally(() => idle(next))
  }
  window.setTimeout(() => idle(next), 1500)
}

export default function PageHost() {
  const [page] = createResource(() => route.active, loadPage)
  return (
    <Show
      when={page.latest}
      fallback={
        <div class="flex min-h-0 flex-1 items-center justify-center">
          <LoaderCircle class="size-4 animate-spin text-muted-foreground/60" strokeWidth={1.9} />
        </div>
      }
    >
      {(component) => <Dynamic component={component()} />}
    </Show>
  )
}
