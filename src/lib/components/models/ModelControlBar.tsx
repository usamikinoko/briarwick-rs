import {
  Camera,
  Eraser,
  FileBox,
  FolderOpen,
  Lightbulb,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  SkipBack,
  Sun
} from 'lucide-solid'
import { createMemo, Show } from 'solid-js'
import { Button } from '$lib/components/ui/button'
import { Tooltip } from '$lib/components/ui/tooltip'
import { exportImage } from '$lib/components/imaging/export'
import { pushMessage } from '$lib/stores/message.svelte'
import { cn } from '$lib/utils/cn'
import ModelAction from './ModelAction'
import ModelClipSelect from './ModelClipSelect'
import ModelSlider from './ModelSlider'
import { groundItem } from './ground-modes'
import { modeItem } from './modes'
import { stageTheme } from './stage-themes'
import {
  clearModel,
  cycleGround,
  cycleMode,
  cycleTheme,
  modelEngine,
  modelView,
  pickModel,
  resetAnimation,
  selectAnimation,
  setLightAngle,
  toggleAnimation,
  toggleFullscreen,
  toggleLight,
  toggleRotate
} from './view.svelte'

export default function ModelControlBar() {
  const mode = createMemo(() => modeItem(modelView.mode))
  const ready = () => modelView.status === 'ready'
  const path = () => modelView.source?.path ?? ''
  const animated = () => modelView.clips.length > 0
  const clipName = () => modelView.clips[modelView.clipIndex] ?? ''
  const clipLabel = () => (clipName() ? `（${clipName()}）` : '')
  const ground = createMemo(() => groundItem(modelView.ground))
  const theme = createMemo(() => stageTheme(modelView.theme))
  const ThemeIcon = () => (modelView.theme === 'light' ? Sun : Moon)

  function resetView(): void {
    modelEngine.current?.resetView()
  }

  async function screenshot(): Promise<void> {
    const engine = modelEngine.current
    if (!engine) return

    try {
      await exportImage(await engine.capture(), 'png')
    } catch {
      pushMessage({ title: '截图失败', tone: 'error' })
    }
  }

  return (
    <div class="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-line px-3">
      <div class="flex min-w-0 flex-1 items-center gap-1.5">
        <Tooltip label={path() || '选择 glTF 模型文件'} class="w-full min-w-0 max-w-[420px]">
          <button
            type="button"
            class={cn(
              'flex h-8 w-full min-w-0 max-w-[420px] items-center gap-2 rounded-md border border-line bg-background/60 px-2.5 text-[12px]',
              'outline-none transition-colors hover:border-line-strong focus-visible:ring-2 focus-visible:ring-ring/40'
            )}
            onClick={() => void pickModel()}
          >
            <FileBox class="size-3.5 shrink-0 text-muted-foreground/70" strokeWidth={1.9} />
            <Show
              when={path()}
              fallback={<span class="truncate text-muted-foreground/80">尚未选择模型</span>}
            >
              <span class="truncate text-foreground">{path()}</span>
            </Show>
          </button>
        </Tooltip>

        <Button
          variant="solid"
          size="icon"
          class="size-8 shrink-0"
          disabled={modelView.status === 'loading'}
          tooltip="选择 glTF 模型"
          onClick={() => void pickModel()}
        >
          <FolderOpen class="size-[15px]" strokeWidth={2} />
        </Button>

        <Button
          variant="outline"
          size="icon"
          class="size-8 shrink-0"
          disabled={!modelView.source}
          tooltip="清空模型"
          onClick={clearModel}
        >
          <Eraser class="size-[15px]" strokeWidth={1.9} />
        </Button>
      </div>

      <div class="flex shrink-0 items-center gap-1">
        <Show when={animated()}>
          <Show when={modelView.clips.length > 1}>
            <ModelClipSelect
              clips={modelView.clips}
              index={modelView.clipIndex}
              onSelect={selectAnimation}
            />
          </Show>
          <ModelAction
            icon={modelView.playing ? Pause : Play}
            label={`${modelView.playing ? '暂停' : '播放'}动画${clipLabel()}`}
            active={modelView.playing}
            pressed={modelView.playing}
            disabled={!ready()}
            onClick={toggleAnimation}
          />
          <ModelAction
            icon={SkipBack}
            label={`动画复位${clipLabel()}`}
            disabled={!ready()}
            onClick={resetAnimation}
          />
        </Show>
        <ModelAction
          icon={Lightbulb}
          label={`光源旋转：${modelView.lightAngle}°`}
          active={modelView.light}
          pressed={modelView.light}
          disabled={!ready()}
          onClick={toggleLight}
        />
        <Show when={modelView.light && ready()}>
          <ModelSlider
            value={modelView.lightAngle}
            min={0}
            max={360}
            step={1}
            suffix="°"
            ariaLabel="光源方位角"
            onChange={setLightAngle}
          />
        </Show>
        <ModelAction
          icon={ThemeIcon()}
          label={`舞台背景：${theme().label}`}
          disabled={!ready()}
          onClick={cycleTheme}
        />
        <ModelAction
          icon={ground().icon}
          label={`地面：${ground().label}`}
          disabled={!ready()}
          onClick={cycleGround}
        />
        <ModelAction
          icon={Repeat}
          label="匀速旋转"
          active={modelView.rotate}
          pressed={modelView.rotate}
          disabled={!ready()}
          onClick={toggleRotate}
        />
        <ModelAction
          icon={mode().icon}
          label={`展示模式：${mode().label}`}
          disabled={!ready()}
          onClick={cycleMode}
        />
        <ModelAction icon={RotateCcw} label="重置视角" disabled={!ready()} onClick={resetView} />
        <ModelAction icon={Camera} label="截图" disabled={!ready()} onClick={() => void screenshot()} />
        <ModelAction
          icon={modelView.fullscreen ? Minimize2 : Maximize2}
          label={modelView.fullscreen ? '退出全屏' : '全屏展示'}
          active={modelView.fullscreen}
          pressed={modelView.fullscreen}
          onClick={toggleFullscreen}
        />
      </div>
    </div>
  )
}
