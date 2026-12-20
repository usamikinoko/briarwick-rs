import { WandSparkles } from 'lucide-solid'
import { For, Match, Show, Switch } from 'solid-js'
import { Dynamic } from 'solid-js/web'
import ConvertTool from '$lib/components/imaging/ConvertTool'
import CropTool from '$lib/components/imaging/CropTool'
import ImagingPlaceholder from '$lib/components/imaging/ImagingPlaceholder'
import StitchTool from '$lib/components/imaging/StitchTool'
import { IMAGING_TOOLS, type ImagingToolId } from '$lib/components/imaging/tools'
import UpscaleTool from '$lib/components/imaging/UpscaleTool'
import { imagingView } from '$lib/components/imaging/view.svelte'
import { ModuleOffView } from '$lib/components/modules/ModuleOffView'
import { ModulePowerBadge } from '$lib/components/modules/ModulePowerBadge'
import { ModulePowerButton } from '$lib/components/modules/ModulePowerButton'
import { Tooltip } from '$lib/components/ui/tooltip'
import { modules } from '$lib/stores/modules.svelte'
import { cn } from '$lib/utils/cn'

export default function ImageEditorPage() {
  const active = () => imagingView.tool
  const running = () => modules.running('imaging')
  const current = () => IMAGING_TOOLS.find((tool) => tool.id === active()) ?? IMAGING_TOOLS[0]

  function select(id: ImagingToolId): void {
    imagingView.tool = id
  }

  return (
    <section class="flex min-h-0 flex-1 flex-col bg-surface" aria-label="图像编辑">
      <header class="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-line px-3">
        <div class="flex min-w-0 items-center gap-2">
          <WandSparkles class="size-[15px] shrink-0 text-muted-foreground" strokeWidth={1.9} />
          <h1 class="shrink-0 text-[13px] font-semibold text-foreground">图像编辑</h1>
          <ModulePowerBadge id="imaging" />
        </div>

        <div class="flex shrink-0 items-center gap-1.5">
          <Show when={running()}>
            <nav class="flex items-center gap-1.5" aria-label="图像编辑子模块">
              <For each={IMAGING_TOOLS}>
                {(tool) => (
                  <Tooltip label={tool.label}>
                    <button
                      type="button"
                      class={cn(
                        'grid size-8 place-items-center rounded-md border outline-none transition-colors',
                        'focus-visible:ring-2 focus-visible:ring-ring/40',
                        active() === tool.id
                          ? 'border-primary/55 bg-primary/[0.07] text-primary'
                          : 'border-line text-muted-foreground hover:border-line-strong hover:text-foreground'
                      )}
                      aria-label={tool.label}
                      aria-current={active() === tool.id ? 'page' : undefined}
                      onClick={() => select(tool.id)}
                    >
                      <Dynamic component={tool.icon} class="size-[15px]" strokeWidth={1.9} />
                    </button>
                  </Tooltip>
                )}
              </For>
            </nav>
          </Show>
          <ModulePowerButton id="imaging" label="图像编辑" />
        </div>
      </header>

      <Show
        when={!running()}
        fallback={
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
        }
      >
        <ModuleOffView label="图像编辑" />
      </Show>
    </section>
  )
}
