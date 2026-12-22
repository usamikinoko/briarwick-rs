import { WandSparkles } from 'lucide-solid'
import { createEffect, For, Match, onCleanup, Switch } from 'solid-js'
import { Dynamic } from 'solid-js/web'
import ConvertTool from '$lib/components/imaging/ConvertTool'
import CropTool from '$lib/components/imaging/CropTool'
import ImagingPlaceholder from '$lib/components/imaging/ImagingPlaceholder'
import StitchTool from '$lib/components/imaging/StitchTool'
import { IMAGING_TOOLS, type ImagingToolId } from '$lib/components/imaging/tools'
import UpscaleTool from '$lib/components/imaging/UpscaleTool'
import { disposeImaging, imagingView } from '$lib/components/imaging/view.svelte'
import { cropSession } from '$lib/components/imaging/crop-session.svelte'
import { Tooltip } from '$lib/components/ui/tooltip'
import { cn } from '$lib/utils/cn'
import { route } from '$lib/stores/route.svelte'

export default function ImageEditorPage() {
  const active = () => imagingView.tool
  const current = () => IMAGING_TOOLS.find((tool) => tool.id === active()) ?? IMAGING_TOOLS[0]

  function select(id: ImagingToolId): void {
    imagingView.tool = id
  }

  createEffect(() => {
    if (route.active === 'imaging') {
      void cropSession.boot()
      return
    }
    disposeImaging()
  })

  onCleanup(() => disposeImaging())

  return (
    <section class="flex min-h-0 flex-1 flex-col bg-surface" aria-label="图像编辑">
      <header class="flex h-11 shrink-0 items-center justify-between gap-4 border-b border-line px-4">
        <div class="flex min-w-0 items-center gap-2">
          <WandSparkles class="size-[18px] shrink-0 text-muted-foreground" strokeWidth={1.9} />
          <h1 class="shrink-0 text-base font-semibold leading-6 text-foreground">图像编辑</h1>
        </div>

        <nav class="flex shrink-0 items-center gap-1.5" aria-label="图像编辑工具">
          <For each={IMAGING_TOOLS}>
            {(tool) => (
              <Tooltip label={tool.label}>
                <button
                  type="button"
                  class={cn(
                    'grid size-8 place-items-center rounded-[4px] border outline-none transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.96]',
                    'focus-visible:ring-2 focus-visible:ring-ring/40',
                    active() === tool.id
                      ? 'border-ring bg-accent text-foreground'
                      : 'border-line text-muted-foreground hover:border-input hover:text-foreground'
                  )}
                  aria-label={tool.label}
                  aria-current={active() === tool.id ? 'page' : undefined}
                  onClick={() => select(tool.id)}
                >
                  <Dynamic component={tool.icon} class="size-[18px]" strokeWidth={1.9} />
                </button>
              </Tooltip>
            )}
          </For>
        </nav>
      </header>

      <Switch fallback={<ImagingPlaceholder tool={current()} />}>
        <Match when={active() === 'crop'}>
          <CropTool />
        </Match>
        <Match when={active() === 'stitch'}>
          <StitchTool />
        </Match>
        <Match when={active() === 'convert'}>
          <ConvertTool />
        </Match>
        <Match when={active() === 'upscale'}>
          <UpscaleTool />
        </Match>
      </Switch>
    </section>
  )
}
