import {
  Box,
  CircleDot,
  CircleX,
  Clapperboard,
  Hand,
  HardDrive,
  MousePointer2,
  Palette,
  Ruler,
  Triangle,
  ZoomIn,
  type LucideIcon
} from 'lucide-solid'
import { createEffect, createMemo, For, onCleanup, onMount, Show } from 'solid-js'
import { Dynamic } from 'solid-js/web'
import { Button } from '$lib/components/ui/button'
import { formatFileSize } from '$lib/utils/format'
import { formatCount, formatLength } from './stats'
import { stageStyle } from './stage-themes'
import { modelEngine, modelView, mountModelStage, pickModel } from './view.svelte'

interface StatRow {
  icon: LucideIcon
  label: string
  value: string
}

export default function ModelStage() {
  let host: HTMLDivElement | undefined

  const size = () => (modelView.source ? formatFileSize(modelView.source.size) : '')
  const interactive = () => modelView.status === 'ready'
  const percent = () =>
    Math.round(Math.min(1, Math.max(0, modelView.progress)) * 100)

  const rows = createMemo((): StatRow[] => {
    const current = modelView.stats
    if (!current) return []

    const list: StatRow[] = [
      { icon: HardDrive, label: '体积', value: size() },
      { icon: Triangle, label: '三角形', value: formatCount(current.triangles) },
      { icon: CircleDot, label: '顶点', value: formatCount(current.vertices) },
      { icon: Box, label: '网格', value: String(current.meshes) },
      { icon: Palette, label: '材质', value: String(current.materials) },
      {
        icon: Ruler,
        label: '尺寸',
        value: current.size.map((value) => formatLength(value)).join(' × ')
      }
    ]

    if (current.animations > 0) {
      list.push({ icon: Clapperboard, label: '动画', value: String(current.animations) })
    }

    return list
  })

  onMount(() => {
    const stage = host
    if (!stage) return
    onCleanup(mountModelStage(stage))
  })

  createEffect(() => {
    const engine = modelEngine.current
    if (!engine) return

    engine.setMode(modelView.mode)
    engine.setGround(modelView.ground)
    engine.setTheme(modelView.theme)
    engine.setLightAngle(modelView.lightAngle)
    engine.setAutoRotate(modelView.rotate)
  })

  return (
    <div
      class={interactive()
        ? 'relative min-h-0 flex-1 cursor-grab overflow-hidden active:cursor-grabbing'
        : 'relative min-h-0 flex-1 overflow-hidden'}
      style={stageStyle(modelView.theme)}
      ref={(element) => {
        host = element
      }}
      role="application"
      aria-label="模型展示区"
    >
      <div
        class="pointer-events-none absolute inset-x-0 top-0 h-[90px]"
        style="background: var(--stage-shade)"
      />

      <Show when={modelView.status === 'loading'}>
        <div class="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div class="rounded-xl border border-[var(--stage-border)] bg-[var(--stage-panel)] px-4 py-3">
            <div class="flex w-[184px] flex-col gap-1.5">
              <div class="flex items-center justify-between gap-3 text-[11px] tabular-nums text-muted-foreground">
                <span class="truncate">正在载入模型</span>
                <span class="shrink-0">{percent()}%</span>
              </div>
              <div class="h-1 overflow-hidden rounded-full bg-foreground/10">
                <div
                  class="h-full rounded-full bg-primary transition-[width] duration-150 ease-out"
                  style={{ width: `${percent()}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </Show>

      <Show when={modelView.status === 'error'}>
        <div class="absolute inset-0 flex items-center justify-center px-6">
          <div class="flex max-w-[320px] flex-col items-center gap-2 rounded-xl border border-[var(--stage-border)] bg-[var(--stage-panel)] px-5 py-4 text-center">
            <CircleX class="size-6 text-[var(--stage-label)]" strokeWidth={1.6} />
            <p class="text-[12.5px] font-medium text-[var(--stage-title)]">无法载入该模型</p>
            <Show when={modelView.detail}>
              <p class="line-clamp-2 break-all text-[11px] leading-relaxed text-[var(--stage-detail)]">
                {modelView.detail}
              </p>
            </Show>
            <Button variant="outline" size="md" class="mt-1" onClick={() => void pickModel()}>
              重新选择
            </Button>
          </div>
        </div>
      </Show>

      <Show when={rows().length > 0}>
        <div class="pointer-events-none absolute bottom-4 left-4 max-w-[320px] rounded-xl border border-[var(--stage-border)] bg-[var(--stage-panel)] px-3 py-2.5">
          <div class="grid grid-cols-[14px_auto_1fr] items-center gap-x-2 gap-y-1.5 text-[11.5px] text-[var(--stage-label)]">
            <For each={rows()}>
              {(row) => (
                <>
                  <Dynamic component={row.icon} class="size-3.5" strokeWidth={1.8} />
                  <span class="whitespace-nowrap">{row.label}</span>
                  <span class="truncate tabular-nums text-[var(--stage-value)]">{row.value}</span>
                </>
              )}
            </For>
          </div>
        </div>
      </Show>

      <div class="pointer-events-none absolute right-4 bottom-4 rounded-xl border border-[var(--stage-border)] bg-[var(--stage-panel)] px-3 py-2.5">
        <ul class="flex flex-col gap-1.5 text-[11.5px] text-[var(--stage-label)]">
          <li class="flex items-center gap-2">
            <MousePointer2 class="size-3.5 shrink-0" strokeWidth={1.8} />
            <span>左键拖动</span>
            <span class="ml-auto pl-4 text-[var(--stage-value)]">旋转</span>
          </li>
          <li class="flex items-center gap-2">
            <Hand class="size-3.5 shrink-0" strokeWidth={1.8} />
            <span>中键拖动</span>
            <span class="ml-auto pl-4 text-[var(--stage-value)]">平移</span>
          </li>
          <li class="flex items-center gap-2">
            <ZoomIn class="size-3.5 shrink-0" strokeWidth={1.8} />
            <span>滚轮</span>
            <span class="ml-auto pl-4 text-[var(--stage-value)]">缩放</span>
          </li>
        </ul>
      </div>
    </div>
  )
}
