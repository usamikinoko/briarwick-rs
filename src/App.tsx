import { onCleanup, onMount, Show } from 'solid-js'
import { TitleBar } from '$lib/components/chrome/TitleBar'
import { Sidebar } from '$lib/components/sidebar/Sidebar'
import PageHost, { prefetchPages } from '$lib/routes/PageHost'
import { ConfirmDialog, CompressDialog, NameDialog } from '$lib/components/ui/dialogs'
import { ContextMenu } from '$lib/components/ui/context-menu'
import { MessageStack } from '$lib/components/ui/message'
import { OverlayScrollbar } from '$lib/components/ui/overlay-scrollbar'
import ImageViewer from '$lib/components/library/ImageViewer'
import { attachLogReporter } from '$lib/bridge/reporter'
import { bindFlushRequests } from '$lib/bridge/flush'
import { bridge } from '$lib/bridge'
import { bindBackgroundPolicy } from '$lib/stores/background.svelte'
import { route } from '$lib/stores/route.svelte'
import { bindWindowState } from '$lib/stores/window-state.svelte'

export default function App() {
  onMount(() => {
    const releaseBackground = bindBackgroundPolicy()
    const releaseWindowState = bindWindowState()
    const releaseReporter = attachLogReporter()
    const releaseFlush = bindFlushRequests()

    prefetchPages(route.active)
    bridge.logs.report({ level: 'info', scope: 'renderer', message: '渲染层已挂载并完成初始化' })

    onCleanup(() => {
      releaseBackground()
      releaseWindowState()
      releaseReporter()
      releaseFlush()
    })
  })

  return (
    <div class="flex h-full w-full flex-col gap-2 overflow-hidden bg-background p-2 text-foreground">
      <TitleBar />
      <main
        class="relative z-0 flex min-h-0 flex-1 overflow-hidden rounded-[4px] bg-surface text-foreground shadow-soft"
        aria-label="主区域"
      >
        <Sidebar />
        <div class="relative z-0 flex min-w-0 flex-1 flex-col overflow-hidden bg-surface">
          <Show when={route.active} keyed>
            <div class="bw-page-in flex min-h-0 flex-1 flex-col">
              <PageHost />
            </div>
          </Show>
        </div>
      </main>
      <ContextMenu />
      <NameDialog />
      <ConfirmDialog />
      <CompressDialog />
      <MessageStack />
      <ImageViewer />
      <OverlayScrollbar />
    </div>
  )
}
