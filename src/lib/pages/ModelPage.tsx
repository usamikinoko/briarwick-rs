import { Box } from 'lucide-solid'
import { createEffect, createSignal, onCleanup, onMount, Show } from 'solid-js'
import ModelControlBar from '$lib/components/models/ModelControlBar'
import ModelStage from '$lib/components/models/ModelStage'
import { ModuleOffView } from '$lib/components/modules/ModuleOffView'
import { ModulePowerBadge } from '$lib/components/modules/ModulePowerBadge'
import { ModulePowerButton } from '$lib/components/modules/ModulePowerButton'
import { leaveFullscreen, modelShell, modelView } from '$lib/components/models/view.svelte'
import { modules } from '$lib/stores/modules.svelte'
import { cn } from '$lib/utils/cn'

export default function ModelPage() {
  const [shell, setShell] = createSignal<HTMLDivElement | null>(null)
  const running = () => modules.running('models')

  createEffect(() => {
    const element = shell()
    if (!element) return
    modelShell.attach(element)
    onCleanup(() => modelShell.detach())
  })

  createEffect(() => {
    if (!running()) setShell(null)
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
      <header class="flex h-11 shrink-0 items-center justify-between gap-4 border-b border-line px-4">
        <div class="flex min-w-0 items-center gap-2">
          <Box class="size-4 shrink-0 text-muted-foreground" strokeWidth={1.9} />
          <h1 class="shrink-0 text-sm font-semibold leading-5 text-foreground">模型展示</h1>
          <ModulePowerBadge id="models" />
        </div>

        <ModulePowerButton id="models" label="模型展示" />
      </header>

      <Show when={running()} fallback={<ModuleOffView label="模型展示" />}>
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
      </Show>
    </section>
  )
}
