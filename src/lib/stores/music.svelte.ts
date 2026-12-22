import { createSignal } from 'solid-js'
import type { MusicErrorCode, MusicNode, MusicTree, MusicTreeResult } from '@ipc/contract'
import { bridge } from '$lib/bridge'
import { appConfig } from '$lib/stores/app-config.svelte'
import { pushMessage, type MessageTone } from '$lib/stores/message.svelte'
import { preference, rememberUsage } from '$lib/stores/usage.svelte'
import { musicMediaUrl } from '$lib/utils/media'

export type MusicPhase = 'idle' | 'loading' | 'ready' | 'error'
export type MusicSort = 'name-asc' | 'name-desc'
export type PlayMode = 'order' | 'loop' | 'single' | 'shuffle'

export const PLAYBACK_SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2] as const
export const PLAY_MODES: readonly PlayMode[] = ['order', 'loop', 'single', 'shuffle']

export interface MusicTrack {
  readonly path: string
  readonly name: string
  readonly dirPath: string
  readonly dirName: string
}

const NOTICE_MS = 3000
const SORT_LABELS: Record<MusicSort, string> = {
  'name-asc': '按名称正序',
  'name-desc': '按名称逆序'
}

const lowered = (path: string): string => path.replace(/[\\/]+$/, '').toLowerCase()

function separatorOf(path: string): string {
  return path.includes('\\') ? '\\' : '/'
}

function joinPath(base: string, name: string): string {
  return `${base.replace(/[\\/]+$/, '')}${separatorOf(base)}${name}`
}

function parentOf(path: string): string {
  const normalized = path.replace(/[\\/]+$/, '')
  const index = Math.max(normalized.lastIndexOf('\\'), normalized.lastIndexOf('/'))
  return index > 0 ? normalized.slice(0, index) : normalized
}

function baseNameOf(path: string): string {
  const normalized = path.replace(/[\\/]+$/, '')
  const index = Math.max(normalized.lastIndexOf('\\'), normalized.lastIndexOf('/'))
  return index >= 0 ? normalized.slice(index + 1) : normalized
}

function isUnder(path: string, base: string): boolean {
  const current = lowered(path)
  const root = lowered(base)
  return current === root || current.startsWith(`${root}${separatorOf(base)}`)
}

function rewritePath(path: string, from: string, to: string): string {
  const tail = path.slice(from.replace(/[\\/]+$/, '').length)
  return `${to}${tail}`
}

function sortNodes(nodes: readonly MusicNode[], mode: MusicSort): MusicNode[] {
  const direction = mode === 'name-desc' ? -1 : 1
  return [...nodes].sort((left, right) => {
    if (left.kind !== right.kind) return left.kind === 'folder' ? -1 : 1
    return (
      direction *
      left.name.localeCompare(right.name, 'zh-Hans-CN', { numeric: true, sensitivity: 'base' })
    )
  })
}

const sortedCache = new WeakMap<readonly MusicNode[], { mode: MusicSort; list: MusicNode[] }>()

function sortedNodes(nodes: readonly MusicNode[], mode: MusicSort): MusicNode[] {
  const cached = sortedCache.get(nodes)
  if (cached && cached.mode === mode) return cached.list
  const list = sortNodes(nodes, mode)
  sortedCache.set(nodes, { mode, list })
  return list
}

function findNode(nodes: readonly MusicNode[], path: string): MusicNode | null {
  for (const node of nodes) {
    if (lowered(node.path) === lowered(path)) return node
    if (node.children) {
      const hit = findNode(node.children, path)
      if (hit) return hit
    }
  }
  return null
}

function firstTrack(nodes: readonly MusicNode[]): MusicNode | null {
  for (const node of nodes) {
    if (node.kind === 'file') return node
    if (node.children) {
      const hit = firstTrack(node.children)
      if (hit) return hit
    }
  }
  return null
}

const [tree, setTree] = createSignal<MusicTree | null>(null)
const [phase, setPhase] = createSignal<MusicPhase>('idle')
const [reason, setReason] = createSignal<MusicErrorCode | null>(null)
const [sort, setSort] = createSignal<MusicSort>('name-asc')
const [expanded, setExpanded] = createSignal<Record<string, boolean>>({})
const [selected, setSelected] = createSignal<string | null>(null)
const [current, setCurrent] = createSignal<MusicTrack | null>(null)
const [playing, setPlaying] = createSignal(false)
const [loading, setLoading] = createSignal(false)
const [currentTime, setCurrentTime] = createSignal(0)
const [duration, setDuration] = createSignal(0)
const [speed, setSpeed] = createSignal(1)
const [mode, setMode] = createSignal<PlayMode>('order')

let loadedRoot = ''
let loadToken = 0
let mutating = false
let audio: HTMLAudioElement | null = null
let loadedPath = ''
let fadeFrame = 0
let mutedLevel = 100

function flash(message: string, tone: MessageTone = 'success'): void {
  pushMessage({ title: message, tone, duration: NOTICE_MS })
}

function failureText(code: MusicErrorCode): string {
  switch (code) {
    case 'no-root':
      return '还没有设置音乐目录'
    case 'missing-root':
      return '目录或文件不存在'
    case 'outside-root':
      return '路径不在音乐目录内'
    case 'invalid-name':
      return '名称不能为空，也不能包含 \\ / : * ? " < > |'
    case 'exists':
      return '同名项目已经存在'
    default:
      return '操作失败，请稍后重试'
  }
}

function rootDir(): string {
  return tree()?.rootDir ?? appConfig.musicRoot
}

function rootName(): string {
  const dir = rootDir()
  return dir ? (dir.split(/[\\/]/).filter(Boolean).pop() ?? '') : ''
}

function trackFromNode(node: MusicNode): MusicTrack {
  const dirPath = parentOf(node.path)
  return { path: node.path, name: node.name, dirPath, dirName: baseNameOf(dirPath) }
}

function playlistOf(track: MusicTrack | null): MusicTrack[] {
  if (!track) return []
  const currentTree = tree()
  if (!currentTree) return []
  const folder = lowered(track.dirPath) === lowered(currentTree.rootDir)
    ? null
    : findNode(currentTree.nodes, track.dirPath)
  const nodes = folder ? (folder.children ?? []) : currentTree.nodes
  return sortedNodes(nodes, sort())
    .filter((node) => node.kind === 'file')
    .map(trackFromNode)
}

function setCurrentTrack(track: MusicTrack | null): void {
  setCurrent(track)
}

function stopFade(): void {
  if (fadeFrame) {
    cancelAnimationFrame(fadeFrame)
    fadeFrame = 0
  }
}

function baseVolume(): number {
  return Math.max(0, Math.min(1, preference.musicVolume / 100))
}

function updateFade(): void {
  stopFade()
  const element = audio
  if (!element) return
  if (!preference.musicFade) {
    element.volume = baseVolume()
    return
  }
  const total = duration()
  if (!Number.isFinite(total) || total <= 0) {
    element.volume = baseVolume()
    return
  }
  const apply = (): boolean => {
    if (!audio) return false
    const level = baseVolume()
    const length = duration()
    if (!preference.musicFade || !Number.isFinite(length) || length <= 0) {
      audio.volume = level
      return false
    }
    const remaining = length - audio.currentTime
    if (remaining > 3) {
      audio.volume = level
      return false
    }
    audio.volume = level * Math.max(0, Math.min(1, remaining / 3))
    return remaining > 0 && !audio.paused
  }
  if (!apply()) return
  const tick = (): void => {
    fadeFrame = 0
    if (!apply()) return
    fadeFrame = requestAnimationFrame(tick)
  }
  fadeFrame = requestAnimationFrame(tick)
}

function handleEnded(): void {
  const track = current()
  if (!track || !audio) return
  stopFade()
  audio.volume = baseVolume()
  if (mode() === 'single') {
    audio.currentTime = 0
    setCurrentTime(0)
    void audio.play().catch(() => undefined)
    return
  }
  const playlist = playlistOf(track)
  if (playlist.length === 0) {
    setPlaying(false)
    return
  }
  const index = playlist.findIndex((item) => lowered(item.path) === lowered(track.path))
  if (mode() === 'shuffle') {
    const pool = playlist.length > 1 ? playlist.filter((item) => item.path !== track.path) : playlist
    const pick = pool[Math.floor(Math.random() * pool.length)]
    if (pick) playTrack(pick.path)
    return
  }
  const nextIndex = index + 1
  if (nextIndex < playlist.length) {
    playTrack(playlist[nextIndex]!.path)
    return
  }
  if (mode() === 'loop') {
    playTrack(playlist[0]!.path)
    return
  }
  setPlaying(false)
}

function ensureAudio(): HTMLAudioElement {
  if (audio) return audio
  const element = new Audio()
  element.preload = 'metadata'
  element.volume = baseVolume()
  element.addEventListener('loadedmetadata', () => {
    setDuration(Number.isFinite(element.duration) ? element.duration : 0)
    setLoading(false)
    updateFade()
  })
  element.addEventListener('durationchange', () => {
    if (Number.isFinite(element.duration)) setDuration(element.duration)
    updateFade()
  })
  element.addEventListener('timeupdate', () => {
    if (!element.seeking) setCurrentTime(element.currentTime)
    if (preference.musicFade && !fadeFrame) updateFade()
  })
  element.addEventListener('play', () => {
    setPlaying(true)
    if (preference.musicFade) updateFade()
  })
  element.addEventListener('pause', () => {
    setPlaying(false)
    stopFade()
  })
  element.addEventListener('playing', () => setLoading(false))
  element.addEventListener('canplay', () => setLoading(false))
  element.addEventListener('ended', handleEnded)
  element.addEventListener('error', () => {
    stopFade()
    element.volume = baseVolume()
    setPlaying(false)
    setLoading(false)
    if (current()) flash('无法播放这张音乐', 'error')
  })
  audio = element
  return element
}

function startPlayback(): void {
  const track = current()
  if (!track) {
    playFirst()
    return
  }
  const element = ensureAudio()
  let loaded = false
  if (!element.src || loadedPath !== lowered(track.path)) {
    element.src = musicMediaUrl(track.path)
    loadedPath = lowered(track.path)
    loaded = true
  }
  if (loaded) {
    element.playbackRate = speed()
    element.volume = baseVolume()
    stopFade()
    setLoading(true)
  }
  void element.play().catch((error: unknown) => {
    setLoading(false)
    if (error instanceof DOMException && error.name === 'AbortError') return
    setPlaying(false)
    flash('无法播放这张音乐', 'error')
  })
}

function playTrack(path: string): void {
  const node = findNode(tree()?.nodes ?? [], path)
  const track = node && node.kind === 'file' ? trackFromNode(node) : null
  if (!track) return
  const active = current()
  if (active && lowered(active.path) === lowered(track.path)) {
    const element = ensureAudio()
    if (element.paused) startPlayback()
    return
  }
  setCurrentTrack(track)
  setCurrentTime(0)
  setDuration(0)
  const element = ensureAudio()
  element.pause()
  stopFade()
  element.volume = baseVolume()
  element.src = musicMediaUrl(track.path)
  loadedPath = lowered(track.path)
  element.playbackRate = speed()
  setLoading(true)
  void element.play().catch((error: unknown) => {
    setLoading(false)
    if (error instanceof DOMException && error.name === 'AbortError') return
    setPlaying(false)
    flash('无法播放这张音乐', 'error')
  })
}

function playFirst(): void {
  const node = firstTrack(tree()?.nodes ?? [])
  if (node) {
    playTrack(node.path)
    return
  }
  flash('音乐目录里还没有音频文件', 'info')
}

function togglePlay(): void {
  const track = current()
  if (!track) {
    playFirst()
    return
  }
  const element = ensureAudio()
  if (element.paused) startPlayback()
  else element.pause()
}

function nextTrack(auto = false): void {
  const track = current()
  if (!track) {
    playFirst()
    return
  }
  const playlist = playlistOf(track)
  if (playlist.length === 0) return
  if (auto && mode() === 'single') {
    const element = ensureAudio()
    stopFade()
    element.volume = baseVolume()
    element.currentTime = 0
    setCurrentTime(0)
    void element.play().catch(() => undefined)
    return
  }
  if (mode() === 'shuffle') {
    const pool = playlist.length > 1 ? playlist.filter((item) => lowered(item.path) !== lowered(track.path)) : playlist
    const pick = pool[Math.floor(Math.random() * pool.length)]
    if (pick) playTrack(pick.path)
    return
  }
  const index = playlist.findIndex((item) => lowered(item.path) === lowered(track.path))
  const next = index + 1
  if (next < playlist.length) playTrack(playlist[next]!.path)
  else if (mode() === 'loop' || mode() === 'single' || !auto) playTrack(playlist[0]!.path)
  else setPlaying(false)
}

function previousTrack(): void {
  const track = current()
  if (!track) {
    playFirst()
    return
  }
  const playlist = playlistOf(track)
  if (playlist.length === 0) return
  if (mode() === 'shuffle') {
    const pool = playlist.length > 1 ? playlist.filter((item) => lowered(item.path) !== lowered(track.path)) : playlist
    const pick = pool[Math.floor(Math.random() * pool.length)]
    if (pick) playTrack(pick.path)
    return
  }
  const index = playlist.findIndex((item) => lowered(item.path) === lowered(track.path))
  const next = index <= 0 ? playlist.length - 1 : index - 1
  playTrack(playlist[next]!.path)
}

function seek(seconds: number): void {
  const element = ensureAudio()
  const total = duration()
  if (!Number.isFinite(seconds)) return
  const target = Math.min(Math.max(seconds, 0), total > 0 ? total : 0)
  element.currentTime = target
  setCurrentTime(target)
  updateFade()
}

function seekBy(delta: number): void {
  seek(currentTime() + delta)
}

function setSpeedRate(rate: number): void {
  if (!PLAYBACK_SPEEDS.includes(rate as (typeof PLAYBACK_SPEEDS)[number])) return
  setSpeed(rate)
  ensureAudio().playbackRate = rate
}

function setVolumeLevel(next: number): void {
  const value = Math.min(100, Math.max(0, Math.round(next)))
  if (value > 0) mutedLevel = value
  rememberUsage({ musicVolume: value })
  updateFade()
}

function toggleMute(): void {
  if (preference.musicVolume > 0) {
    mutedLevel = preference.musicVolume
    setVolumeLevel(0)
    return
  }
  setVolumeLevel(mutedLevel > 0 ? mutedLevel : 100)
}

function cycleMode(): void {
  const index = PLAY_MODES.indexOf(mode())
  setMode(PLAY_MODES[(index + 1) % PLAY_MODES.length]!)
}

function stopPlayback(clear: boolean): void {
  const element = ensureAudio()
  element.pause()
  stopFade()
  element.volume = baseVolume()
  if (clear) {
    element.removeAttribute('src')
    loadedPath = ''
    element.load()
    setCurrentTrack(null)
    setCurrentTime(0)
    setDuration(0)
    setPlaying(false)
    setLoading(false)
  } else {
    setPlaying(false)
  }
}

function relocateCurrent(from: string, to: string, isFolder: boolean): void {
  const track = current()
  if (!track) return
  if (isFolder ? isUnder(track.path, from) : lowered(track.path) === lowered(from)) {
    const path = isFolder ? rewritePath(track.path, from, to) : to
    const dirPath = parentOf(path)
    setCurrentTrack({ path, name: baseNameOf(path), dirPath, dirName: baseNameOf(dirPath) })
  }
}

function dropCurrent(path: string): void {
  const track = current()
  if (!track) return
  if (isUnder(track.path, path)) stopPlayback(true)
}

function applyTree(result: MusicTreeResult): boolean {
  if (!result.ok) {
    flash(failureText(result.code), 'error')
    return false
  }
  setTree(result.tree)
  setPhase('ready')
  setReason(null)
  const track = current()
  if (track && !findNode(result.tree.nodes, track.path)) stopPlayback(true)
  return true
}

async function load(): Promise<void> {
  const token = (loadToken += 1)
  const root = appConfig.musicRoot
  if (!root) {
    setTree(null)
    setReason('no-root')
    setPhase('error')
    stopPlayback(true)
    return
  }
  setPhase('loading')
  try {
    const result = await bridge.music.tree()
    if (token !== loadToken) return
    if (!result.ok) {
      setTree(null)
      setReason(result.code)
      setPhase('error')
      return
    }
    setTree(result.tree)
    setPhase('ready')
    setReason(null)
    if (current()) {
      const track = current()
      if (track) {
        const exists = findNode(result.tree.nodes, track.path)
        if (!exists || exists.kind !== 'file') stopPlayback(true)
      }
    }
  } catch {
    if (token !== loadToken) return
    setTree(null)
    setReason('failed')
    setPhase('error')
  }
}

async function reload(): Promise<void> {
  const root = appConfig.musicRoot
  if (lowered(root) !== lowered(loadedRoot)) {
    loadedRoot = root
    setExpanded({})
    setSelected(null)
  }
  await load()
}

async function refresh(): Promise<void> {
  if (phase() === 'loading') return
  await reload()
  if (phase() === 'ready') flash('列表已刷新')
  else flash(failureText(reason() ?? 'failed'), 'error')
}

function toggleExpand(path: string): void {
  setExpanded((current) => ({ ...current, [path]: !current[path] }))
}

function toggleExpandAll(): void {
  if (Object.values(expanded()).some(Boolean)) {
    setExpanded({})
    return
  }
  const next: Record<string, boolean> = {}
  const walk = (nodes: readonly MusicNode[]): void => {
    nodes.forEach((node) => {
      if (node.kind !== 'folder' || !node.children?.length) return
      next[node.path] = true
      walk(node.children)
    })
  }
  walk(tree()?.nodes ?? [])
  setExpanded(next)
}

function cycleSort(): void {
  const next: MusicSort = sort() === 'name-asc' ? 'name-desc' : 'name-asc'
  setSort(next)
}

async function create(dir: string, name: string): Promise<void> {
  if (!dir || mutating) return
  mutating = true
  try {
    const result = await bridge.music.create(dir, name)
    if (!applyTree(result)) return
    setExpanded((current) => ({ ...current, [dir]: true }))
    setSelected(joinPath(dir, name.trim()))
    flash('已新建目录')
  } catch {
    flash('新建失败', 'error')
  } finally {
    mutating = false
  }
}

async function rename(node: MusicNode, name: string): Promise<void> {
  if (mutating) return
  mutating = true
  try {
    const result = await bridge.music.rename(node.path, name)
    if (!applyTree(result)) return
    const finalName =
      node.kind === 'file' && !/\.[^./\\]+$/.test(name.trim())
        ? `${name.trim()}${node.name.match(/\.[^.]+$/)?.[0] ?? ''}`
        : name.trim()
    const next = joinPath(parentOf(node.path), finalName)
    relocateCurrent(node.path, next, node.kind === 'folder')
    if (lowered(selected() ?? '') === lowered(node.path)) setSelected(next)
    flash('已重命名')
  } catch {
    flash('重命名失败', 'error')
  } finally {
    mutating = false
  }
}

async function remove(node: MusicNode): Promise<void> {
  if (mutating) return
  mutating = true
  try {
    const result = await bridge.music.remove(node.path)
    if (!applyTree(result)) return
    dropCurrent(node.path)
    if (selected() && isUnder(selected()!, node.path)) setSelected(null)
    flash('已移到回收站')
  } catch {
    flash('删除失败', 'error')
  } finally {
    mutating = false
  }
}

async function move(node: MusicNode, targetDir: string): Promise<boolean> {
  if (lowered(parentOf(node.path)) === lowered(targetDir)) {
    flash('已经在这个目录下了', 'info')
    return false
  }
  if (mutating) return false
  mutating = true
  try {
    const result = await bridge.music.move(node.path, targetDir)
    if (!result.ok) {
      flash(failureText(result.code), 'error')
      return false
    }
    setTree(result.tree)
    const next = joinPath(targetDir, baseNameOf(node.path))
    relocateCurrent(node.path, next, node.kind === 'folder')
    if (lowered(selected() ?? '') === lowered(node.path)) setSelected(next)
    setExpanded((current) => ({ ...current, [targetDir]: true }))
    flash('已移动')
    return true
  } catch {
    flash('移动失败', 'error')
    return false
  } finally {
    mutating = false
  }
}

async function reveal(path: string): Promise<void> {
  try {
    await bridge.music.reveal(path)
  } catch {
    flash('无法打开资源管理器', 'error')
  }
}

function targetDir(): string {
  const marked = selected()
  const currentTree = tree()
  if (!marked) return currentTree?.rootDir ?? ''
  if (lowered(marked) === lowered(currentTree?.rootDir ?? '')) return marked
  const folder = findNode(currentTree?.nodes ?? [], marked)
  return folder?.kind === 'folder' ? marked : parentOf(marked)
}

export const music = {
  get root(): string {
    return rootDir()
  },
  get rootName(): string {
    return rootName()
  },
  get nodes(): MusicNode[] {
    return sortedNodes(tree()?.nodes ?? [], sort())
  },
  get phase(): MusicPhase {
    return phase()
  },
  get reason(): MusicErrorCode | null {
    return reason()
  },
  get sortLabel(): string {
    return SORT_LABELS[sort()]
  },
  get expanded(): Record<string, boolean> {
    return expanded()
  },
  get selected(): string | null {
    return selected()
  },
  get targetDir(): string {
    return targetDir()
  },
  get anyExpanded(): boolean {
    return Object.values(expanded()).some(Boolean)
  },
  get current(): MusicTrack | null {
    return current()
  },
  get playing(): boolean {
    return playing()
  },
  get loading(): boolean {
    return loading()
  },
  get time(): number {
    return currentTime()
  },
  get duration(): number {
    return duration()
  },
  get speed(): number {
    return speed()
  },
  get mode(): PlayMode {
    return mode()
  },
  get fade(): boolean {
    return preference.musicFade
  },
  setFade(next: boolean): void {
    rememberUsage({ musicFade: next })
    updateFade()
  },
  get volume(): number {
    return preference.musicVolume
  },
  setVolume: setVolumeLevel,
  toggleMute,
  childrenOf(node: MusicNode): MusicNode[] {
    return sortedNodes(node.children ?? [], sort())
  },
  playlistOf,
  reload,
  refresh,
  toggleExpand,
  toggleExpandAll,
  cycleSort,
  select(path: string | null): void {
    setSelected(path)
  },
  create,
  rename,
  remove,
  move,
  reveal,
  playTrack,
  playFirst,
  togglePlay,
  next: () => nextTrack(false),
  previous: previousTrack,
  seek,
  seekBy,
  setSpeed: setSpeedRate,
  cycleMode
}
