import { createSignal } from 'solid-js'
import type { ModelSource } from '@ipc/contract'
import { bridge } from '$lib/bridge'
import type { GroundKind } from './ground'
import { nextGround } from './ground-modes'
import { loadErrorText } from './load-error'
import { nextMode, type DisplayMode } from './modes'
import { ModelViewer, type ModelViewSnapshot } from './model-viewer'
import { nextStageTheme, type StageTheme } from './stage-themes'
import type { ModelStats } from './stats'
import { background } from '$lib/stores/background.svelte'
import { setModuleCleanup } from '$lib/stores/modules.svelte'

export type ModelStatus = 'empty' | 'loading' | 'ready' | 'error'

const [source, setSource] = createSignal<ModelSource | null>(null)
const [status, setStatus] = createSignal<ModelStatus>('empty')
const [progress, setProgress] = createSignal(0)
const [detail, setDetail] = createSignal('')
const [stats, setStats] = createSignal<ModelStats | null>(null)
const [mode, setMode] = createSignal<DisplayMode>('material')
const [ground, setGround] = createSignal<GroundKind>('grid')
const [theme, setTheme] = createSignal<StageTheme>('dark')
const [rotate, setRotate] = createSignal(false)
const [light, setLight] = createSignal(false)
const [lightAngle, setLightAngleValue] = createSignal(0)
const [playing, setPlaying] = createSignal(false)
const [clips, setClips] = createSignal<string[]>([])
const [clipIndex, setClipIndex] = createSignal(0)
const [fullscreen, setFullscreen] = createSignal(false)

export const modelView = {
  get source(): ModelSource | null {
    return source()
  },
  set source(value: ModelSource | null) {
    setSource(value)
  },
  get status(): ModelStatus {
    return status()
  },
  set status(value: ModelStatus) {
    setStatus(value)
  },
  get progress(): number {
    return progress()
  },
  set progress(value: number) {
    setProgress(value)
  },
  get detail(): string {
    return detail()
  },
  set detail(value: string) {
    setDetail(value)
  },
  get stats(): ModelStats | null {
    return stats()
  },
  set stats(value: ModelStats | null) {
    setStats(value)
  },
  get mode(): DisplayMode {
    return mode()
  },
  set mode(value: DisplayMode) {
    setMode(value)
  },
  get ground(): GroundKind {
    return ground()
  },
  set ground(value: GroundKind) {
    setGround(value)
  },
  get theme(): StageTheme {
    return theme()
  },
  set theme(value: StageTheme) {
    setTheme(value)
  },
  get rotate(): boolean {
    return rotate()
  },
  set rotate(value: boolean) {
    setRotate(value)
  },
  get light(): boolean {
    return light()
  },
  set light(value: boolean) {
    setLight(value)
  },
  get lightAngle(): number {
    return lightAngle()
  },
  set lightAngle(value: number) {
    setLightAngleValue(value)
  },
  get playing(): boolean {
    return playing()
  },
  set playing(value: boolean) {
    setPlaying(value)
  },
  get clips(): string[] {
    return clips()
  },
  set clips(value: string[]) {
    setClips(value)
  },
  get clipIndex(): number {
    return clipIndex()
  },
  set clipIndex(value: number) {
    setClipIndex(value)
  },
  get fullscreen(): boolean {
    return fullscreen()
  },
  set fullscreen(value: boolean) {
    setFullscreen(value)
  }
}

const [engine, setEngineState] = createSignal<ModelViewer | null>(null)
let shell: HTMLElement | null = null
let stageHost: HTMLElement | null = null
let loadToken = 0
let savedView: ModelViewSnapshot | null = null

export const modelShell = {
  attach(element: HTMLElement | null): void {
    shell = element
  },
  detach(): void {
    shell = null
  }
}

export const modelEngine = {
  get current(): ModelViewer | null {
    return engine()
  }
}

function ensureEngine(): ModelViewer {
  const existing = engine()
  if (existing) return existing

  const canvas = document.createElement('canvas')
  canvas.className = 'absolute inset-0 size-full'
  const created = new ModelViewer(canvas)
  setEngineState(created)
  return created
}

async function loadModel(): Promise<void> {
  const current = engine()
  const currentSource = modelView.source
  if (!current || !currentSource || current.loadedUrl === currentSource.url) return

  const id = (loadToken += 1)
  modelView.status = 'loading'
  modelView.progress = 0

  try {
    const nextStats = await current.load(currentSource.url, (ratio) => {
      if (id === loadToken) modelView.progress = ratio
    })
    if (id !== loadToken || current !== engine()) return

    const animation = current.animation
    const names = animation.names
    const wantedClip = Math.min(modelView.clipIndex, Math.max(names.length - 1, 0))
    const wantedPlaying = modelView.playing
    if (names.length > 0 && (wantedClip > 0 || wantedPlaying)) {
      current.setAnimation(wantedClip)
      if (!wantedPlaying) current.toggleAnimation()
    }
    if (savedView) {
      current.restoreView(savedView)
      savedView = null
    }

    const restored = current.animation
    modelView.stats = nextStats
    modelView.clips = restored.names
    modelView.clipIndex = restored.index
    modelView.playing = restored.playing
    modelView.progress = 1
    modelView.status = 'ready'
  } catch (error) {
    if (id !== loadToken || current !== engine()) return
    modelView.status = 'error'
    modelView.stats = null
    modelView.clips = []
    modelView.clipIndex = 0
    modelView.playing = false
    modelView.detail = loadErrorText(error)
  }
}

function presentStage(): void {
  const host = stageHost
  if (!host) return

  const current = ensureEngine()
  if (!current.element.isConnected) host.appendChild(current.element)
  current.resize(host.clientWidth, host.clientHeight)
  if (!background.hidden) current.resume()
  void loadModel()
}

function releaseEngine(): void {
  const current = engine()
  if (!current) return

  if (current.loadedUrl) savedView = current.snapshotView()
  loadToken += 1
  setEngineState(null)
  current.element.remove()
  current.dispose()
}

background.onHidden(() => engine()?.suspend())
background.onVisible(() => {
  if (!stageHost) return
  const current = engine()
  if (current) current.resume()
  else presentStage()
})
background.onIdle(releaseEngine)

export function mountModelStage(host: HTMLElement): () => void {
  stageHost = host
  const observer = new ResizeObserver(([entry]) => {
    engine()?.resize(entry.contentRect.width, entry.contentRect.height)
  })
  observer.observe(host)
  presentStage()

  return () => {
    if (stageHost === host) stageHost = null
    observer.disconnect()
    const current = engine()
    if (!current) return
    current.suspend()
    current.element.remove()
  }
}

function resetControls(): void {
  loadToken += 1
  modelEngine.current?.clear()
  savedView = null

  modelView.mode = 'material'
  modelView.ground = 'grid'
  modelView.theme = 'dark'
  modelView.rotate = false
  modelView.light = false
  modelView.lightAngle = 0
  modelView.playing = false
  modelView.clips = []
  modelView.clipIndex = 0
  modelView.stats = null
  modelView.progress = 0
  modelView.detail = ''
}

export async function pickModel(): Promise<void> {
  const picked = await bridge.models.pick()
  if (!picked) return

  resetControls()
  modelView.source = picked
  await loadModel()
}

export function cycleMode(): void {
  modelView.mode = nextMode(modelView.mode)
}

export function cycleGround(): void {
  modelView.ground = nextGround(modelView.ground)
}

export function cycleTheme(): void {
  modelView.theme = nextStageTheme(modelView.theme)
}

export function toggleRotate(): void {
  modelView.rotate = !modelView.rotate
}

export function toggleLight(): void {
  modelView.light = !modelView.light
}

export function setLightAngle(angle: number): void {
  const next = Math.max(0, Math.min(360, Math.round(angle)))
  modelView.lightAngle = next
  modelEngine.current?.setLightAngle(next)
}

export function toggleAnimation(): void {
  const current = modelEngine.current
  if (!current) return
  modelView.playing = current.toggleAnimation()
}

export function resetAnimation(): void {
  modelEngine.current?.resetAnimation()
}

export function selectAnimation(index: number): void {
  const current = modelEngine.current
  if (!current) return

  current.setAnimation(index)
  const next = current.animation
  modelView.playing = next.playing
  modelView.clipIndex = next.index
}

export function clearModel(): void {
  resetControls()
  modelView.source = null
  modelView.status = 'empty'
}

export function toggleFullscreen(): void {
  if (document.fullscreenElement) {
    void document.exitFullscreen().catch(() => undefined)
    return
  }

  const target = shell
  if (!target) return
  void target.requestFullscreen({ navigationUI: 'hide' }).catch(() => undefined)
}

export function leaveFullscreen(): void {
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined)
  modelView.fullscreen = false
}

function disposeModels(): void {
  resetControls()
  const current = engine()
  setEngineState(null)
  stageHost = null
  if (current) {
    current.element.remove()
    current.dispose()
  }
  leaveFullscreen()
  modelView.source = null
  modelView.status = 'empty'
}

setModuleCleanup('models', disposeModels)
