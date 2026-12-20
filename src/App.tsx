import { onCleanup, onMount, Show } from 'solid-js'
import { TitleBar } from '$lib/components/chrome/TitleBar'
import { Sidebar } from '$lib/components/sidebar/Sidebar'
import { StatusBar } from '$lib/components/status/StatusBar'
import PageHost, { prefetchPages } from '$lib/routes/PageHost'
import { ConfirmDialog, CompressDialog, NameDialog } from '$lib/components/ui/dialogs'
import { ContextMenu } from '$lib/components/ui/context-menu'
import { MessageStack } from '$lib/components/ui/message'
import ImageViewer from '$lib/components/library/ImageViewer'
import { attachLogReporter } from '$lib/bridge/reporter'
import { bindFlushRequests } from '$lib/bridge/flush'
import { bridge } from '$lib/bridge'
import { bindBackgroundPolicy } from '$lib/stores/background.svelte'
import { bindMemoryMeter } from '$lib/stores/memory.svelte'
import { bindModulePower } from '$lib/stores/modules.svelte'
import { route } from '$lib/stores/route.svelte'
import { bindWindowState } from '$lib/stores/window-state.svelte'

export default function App() {
  onMount(() => {
    const releaseBackground = bindBackgroundPolicy()
    const releaseModulePower = bindModulePower()
    const releaseWindowState = bindWindowState()
    const releaseMemoryMeter = bindMemoryMeter()
    const releaseReporter = attachLogReporter()
    const releaseFlush = bindFlushRequests()

    prefetchPages(route.active)
    bridge.logs.report({ level: 'info', scope: 'renderer', message: '渲染层已挂载并完成初始化' })

    onCleanup(() => {
      releaseBackground()
      releaseModulePower()
      releaseWindowState()
      releaseMemoryMeter()
      releaseReporter()
      releaseFlush()
    })
  })

  return (
    <div class="flex h-full w-full flex-col overflow-hidden bg-background">
      <TitleBar />
      <div class="flex min-h-0 flex-1">
        <Sidebar />
        <main
          class="relative z-0 flex min-w-0 flex-1 flex-col overflow-hidden bg-background"
          aria-label="工作区"
        >
          <Show when={route.active} keyed>
            <div class="bw-page-in flex min-h-0 flex-1 flex-col">
              <PageHost />
            </div>
          </Show>
        </main>
      </div>
      <StatusBar />
      <ContextMenu />
      <NameDialog />
      <ConfirmDialog />
      <CompressDialog />
      <MessageStack />
      <ImageViewer />
    </div>
  )
}
