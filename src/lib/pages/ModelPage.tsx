import { Box } from 'lucide-solid'
import { createEffect, createSignal, onCleanup, onMount } from 'solid-js'
import ModelControlBar from '$lib/components/models/ModelControlBar'
import ModelStage from '$lib/components/models/ModelStage'
import { leaveFullscreen, modelShell, modelView } from '$lib/components/models/view.svelte'
import { cn } from '$lib/utils/cn'

export default function ModelPage() {
  const [shell, setShell] = createSignal<HTMLDivElement | null>(null)

  createEffect(() => {
    const element = shell()
    if (!element) return
    modelShell.attach(element)
    onCleanup(() => modelShell.detach())
  })

  onMount(() => {
    const sync = (): void => {
      const element = shell()
      modelView.fullscreen = element !== null && document.fullscreenElement === element
    }

    document.addEventListener('fullscreenchange', sync)
    onCleanup(() => {
      document.removeEventListener('fullscreenchange', sync)
      leaveFullscreen()
    })
  })

  return (
    <section class="relative flex min-h-0 flex-1 flex-col bg-surface" aria-label="模型展示">
      <header class="flex h-10 shrink-0 items-center justify-between gap-4 border-b border-line px-4">
        <div class="flex min-w-0 items-center gap-2">
          <Box class="size-4 shrink-0 text-muted-foreground" strokeWidth={1.9} />
          <h1 class="shrink-0 text-sm font-semibold leading-5 text-foreground">模型展示</h1>
        </div>
      </header>

      <div
        ref={(element) => {
          setShell(element)
          modelShell.attach(element)
        }}
        class={cn(
          'flex min-h-0 flex-1 flex-col bg-surface',
          modelView.fullscreen && 'fixed inset-0 z-overlay'
        )}
      >
        <ModelControlBar />
        <ModelStage />
      </div>
    </section>
  )
}
