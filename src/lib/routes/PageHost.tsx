import { createRenderEffect, createSignal, For, Show, type Component } from 'solid-js'
import { Dynamic } from 'solid-js/web'
import { LoaderCircle } from 'lucide-solid'
import type { PageId } from '$lib/routes/nav'
import { route } from '$lib/stores/route.svelte'

const loaders: Record<PageId, () => Promise<{ default: Component }>> = {
  workspace: () => import('$lib/pages/WorkspacePage'),
  images: () => import('$lib/pages/ImageManagerPage'),
  imaging: () => import('$lib/pages/ImageEditorPage'),
  notes: () => import('$lib/pages/NotesPage'),
  journal: () => import('$lib/pages/JournalPage'),
  music: () => import('$lib/pages/MusicPage'),
  pastebin: () => import('$lib/pages/PastebinPage'),
  logs: () => import('$lib/pages/LogMonitorPage'),
  settings: () => import('$lib/pages/SettingsPage'),
  dashboard: () => import('$lib/pages/DashboardPage'),
  changelog: () => import('$lib/pages/ChangelogPage')
}

interface MountedPage {
  readonly id: PageId
  readonly component: Component
}

const cache = new Map<PageId, Component>()
const pending = new Map<PageId, Promise<Component>>()
const requested = new Set<PageId>()
const [mounted, setMounted] = createSignal<readonly MountedPage[]>([])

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

function addMounted(id: PageId, component: Component): void {
  setMounted((list) => (list.some((page) => page.id === id) ? list : [...list, { id, component }]))
}

function mountPage(id: PageId): void {
  if (requested.has(id)) return
  requested.add(id)

  // 已预取的页面同步挂载，避免切页时先闪一帧加载指示器
  const loaded = cache.get(id)
  if (loaded) {
    addMounted(id, loaded)
    return
  }

  void loadPage(id)
    .then((component) => addMounted(id, component))
    .catch(() => requested.delete(id))
}

// 按需预取代码块但不真正挂载；所有页面都在空闲时预热，切页不再等分包下载。
const WARM_PAGES = Object.keys(loaders) as PageId[]

export function prefetchPage(id: PageId): void {
  void loadPage(id)
}

export function prefetchPages(current: PageId): void {
  const idle = window.requestIdleCallback ?? ((callback: () => void) => window.setTimeout(callback, 600))
  const queue = WARM_PAGES.filter((id) => id !== current)
  const next = (): void => {
    const id = queue.shift()
    if (!id) return
    void loadPage(id).finally(() => idle(next))
  }
  window.setTimeout(() => idle(next), 200)
}

export default function PageHost() {
  // 新页面尚未就绪时继续显示上一页，避免切页过程出现空白帧
  const [displayed, setDisplayed] = createSignal<PageId>(route.active)

  createRenderEffect(() => {
    const id = route.active
    mountPage(id)
    if (mounted().some((page) => page.id === id)) setDisplayed(id)
  })

  const activeMounted = () => mounted().some((page) => page.id === displayed())

  return (
    <div class="relative flex min-h-0 flex-1 flex-col">
      {/* KeepAlive：所有访问过的页面常驻挂载，用叠层 + visibility 切换。
          display:none 会让子页面的 ResizeObserver 收到 0 宽并在恢复时重排，
          绝对定位叠层则保持布局尺寸，切页不再抖动或重播入场动画。 */}
      <For each={mounted()}>
        {(page) => {
          const active = () => displayed() === page.id
          return (
            <div
              class="absolute inset-0 flex min-h-0 flex-col"
              style={{
                visibility: active() ? 'visible' : 'hidden',
                'content-visibility': active() ? 'visible' : 'hidden',
                'pointer-events': active() ? undefined : 'none',
                'z-index': active() ? 1 : 0
              }}
              aria-hidden={active() ? undefined : 'true'}
              inert={!active()}
            >
              <Dynamic component={page.component} />
            </div>
          )
        }}
      </For>

      <Show when={!activeMounted()}>
        <div class="flex min-h-0 flex-1 items-center justify-center">
          <LoaderCircle class="size-[18px] animate-spin text-muted-foreground/60" strokeWidth={1.9} />
        </div>
      </Show>
    </div>
  )
}
