import { createStore, unwrap } from 'solid-js/store'
import {
  DEFAULT_PRIMARY_COLOR,
  EDITOR_FONT,
  EDITOR_WIDTH,
  type LibraryLayout,
  type LibrarySort,
  type NoteSortMode,
  type SettingsSectionId,
  type ThemeMode,
  type UsageState
} from '@ipc/contract'
import { bridge } from '$lib/bridge'
import { registerFlush } from '$lib/bridge/flush'

const FALLBACK: UsageState = {
  page: 'dashboard',
  sidebarCollapsed: false,
  imageDir: '',
  cardSize: 2,
  sort: 'name-asc',
  layout: 'grid',
  settingsSection: 'image',
  theme: 'light',
  primaryColor: DEFAULT_PRIMARY_COLOR,
  markdownTheme: 'default',
  notesFontSize: EDITOR_FONT.default,
  journalFontSize: EDITOR_FONT.default,
  musicFade: false,
  musicVolume: 100,
  outline: true,
  lineNumbers: true,
  blankLineHeight: false,
  editorWidth: EDITOR_WIDTH.min,
  editorStats: true,
  treeWords: true,
  noteHotkeys: {},
  imageMaxHeight: 320,
  notesSort: 'name-asc',
  journalSort: 'name-asc',
  notesImageLayout: true,
  journalImageLayout: true,
  notesTabs: [],
  notesActive: '',
  journalTabs: [],
  journalActive: '',
  dashboardAuto: true,
  dashCards: true,
  dashRecent: true,
  dashHeat: true
}

const [state, setState] = createStore<UsageState>({ ...FALLBACK })

export const usage = {
  get page(): string {
    return state.page
  },
  get sidebarCollapsed(): boolean {
    return state.sidebarCollapsed
  },
  get imageDir(): string {
    return state.imageDir
  },
  get cardSize(): number {
    return state.cardSize
  },
  get sort(): LibrarySort {
    return state.sort
  },
  get layout(): LibraryLayout {
    return state.layout
  }
}

export const preference = {
  get settingsSection(): SettingsSectionId {
    return state.settingsSection
  },
  get theme(): ThemeMode {
    return state.theme
  },
  get primaryColor(): string {
    return state.primaryColor
  },
  get markdownTheme(): string {
    return state.markdownTheme
  },
  get musicFade(): boolean {
    return state.musicFade
  },
  get musicVolume(): number {
    return state.musicVolume
  },
  get notesFontSize(): number {
    return state.notesFontSize
  },
  get journalFontSize(): number {
    return state.journalFontSize
  },
  get outline(): boolean {
    return state.outline
  },
  get lineNumbers(): boolean {
    return state.lineNumbers
  },
  get blankLineHeight(): boolean {
    return state.blankLineHeight
  },
  get editorWidth(): number {
    return state.editorWidth
  },
  get editorStats(): boolean {
    return state.editorStats
  },
  get treeWords(): boolean {
    return state.treeWords
  },
  get noteHotkeys(): Readonly<Record<string, string>> {
    return state.noteHotkeys
  },
  get imageMaxHeight(): number {
    return state.imageMaxHeight
  },
  get notesSort(): NoteSortMode {
    return state.notesSort
  },
  get journalSort(): NoteSortMode {
    return state.journalSort
  },
  get notesImageLayout(): boolean {
    return state.notesImageLayout
  },
  get journalImageLayout(): boolean {
    return state.journalImageLayout
  },
  get notesTabs(): readonly string[] {
    return state.notesTabs
  },
  get notesActive(): string {
    return state.notesActive
  },
  get journalTabs(): readonly string[] {
    return state.journalTabs
  },
  get journalActive(): string {
    return state.journalActive
  },
  get dashboardAuto(): boolean {
    return state.dashboardAuto
  },
  get dashCards(): boolean {
    return state.dashCards
  },
  get dashRecent(): boolean {
    return state.dashRecent
  },
  get dashHeat(): boolean {
    return state.dashHeat
  }
}

export async function hydrateUsage(): Promise<void> {
  try {
    setState({ ...FALLBACK, ...(await bridge.usage.read()) })
  } catch {
    setState({ ...FALLBACK })
  }
}

let saveTimer: ReturnType<typeof setTimeout> | null = null

function flushUsage(): Promise<unknown> {
  if (saveTimer) {
    clearTimeout(saveTimer)
    saveTimer = null
  }
  return bridge.usage.save(unwrap(state)).catch(() => undefined)
}

registerFlush(() => flushUsage())

export function rememberUsage(patch: Partial<UsageState>): void {
  setState(patch)
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    saveTimer = null
    void bridge.usage.save(unwrap(state)).catch(() => undefined)
  }, 160)
}

export function setSidebarCollapsed(collapsed: boolean): void {
  if (state.sidebarCollapsed === collapsed) return
  rememberUsage({ sidebarCollapsed: collapsed })
}

export function toggleSidebar(): void {
  setSidebarCollapsed(!state.sidebarCollapsed)
}
