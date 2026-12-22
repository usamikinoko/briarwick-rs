import { createSignal } from 'solid-js'
import type { CosSyncConfig } from '@ipc/contract'
import { bridge } from '$lib/bridge'
import { appConfig, saveAppConfig } from '$lib/stores/app-config.svelte'

export type SaveState = 'idle' | 'saving' | 'saved' | 'error'
export type SyncTarget = 'image' | 'notes' | 'journal' | 'music'

function normalize(path: string): string {
  return path.trim().replace(/[\\/]+$/, '').toLowerCase()
}

function signature(sync: CosSyncConfig): string {
  return JSON.stringify(
    Object.entries(sync)
      .map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value])
      .sort((left, right) => String(left[0]).localeCompare(String(right[0])))
  )
}

const [draftImageRoot, setDraftImageRoot] = createSignal('')
const [draftNotesRoot, setDraftNotesRoot] = createSignal('')
const [draftJournalRoot, setDraftJournalRoot] = createSignal('')
const [draftMusicRoot, setDraftMusicRoot] = createSignal('')
const [draftMaxUpload, setDraftMaxUpload] = createSignal(2 * 1024 * 1024)
const [draftDownloadDir, setDraftDownloadDir] = createSignal('')
const [draftImageSync, setDraftImageSync] = createSignal<CosSyncConfig>({ ...appConfig.imageSync })
const [draftNotesSync, setDraftNotesSync] = createSignal<CosSyncConfig>({ ...appConfig.notesSync })
const [draftJournalSync, setDraftJournalSync] = createSignal<CosSyncConfig>({ ...appConfig.journalSync })
const [draftMusicSync, setDraftMusicSync] = createSignal<CosSyncConfig>({ ...appConfig.musicSync })
const [state, setState] = createSignal<SaveState>('idle')

export const settingsDraft = {
  get imageRoot(): string {
    return draftImageRoot()
  },
  get notesRoot(): string {
    return draftNotesRoot()
  },
  get journalRoot(): string {
    return draftJournalRoot()
  },
  get musicRoot(): string {
    return draftMusicRoot()
  },
  get maxUploadBytes(): number {
    return draftMaxUpload()
  },
  get downloadDir(): string {
    return draftDownloadDir()
  },
  get imageSync(): CosSyncConfig {
    return draftImageSync()
  },
  get notesSync(): CosSyncConfig {
    return draftNotesSync()
  },
  get journalSync(): CosSyncConfig {
    return draftJournalSync()
  },
  get musicSync(): CosSyncConfig {
    return draftMusicSync()
  },
  get dirty(): boolean {
    return (
      normalize(draftImageRoot()) !== normalize(appConfig.imageRoot) ||
      normalize(draftNotesRoot()) !== normalize(appConfig.notesRoot) ||
      normalize(draftJournalRoot()) !== normalize(appConfig.journalRoot) ||
      normalize(draftMusicRoot()) !== normalize(appConfig.musicRoot) ||
      draftMaxUpload() !== appConfig.maxUploadBytes ||
      normalize(draftDownloadDir()) !== normalize(appConfig.imagingDownloadDir) ||
      signature(draftImageSync()) !== signature(appConfig.imageSync) ||
      signature(draftNotesSync()) !== signature(appConfig.notesSync) ||
      signature(draftJournalSync()) !== signature(appConfig.journalSync) ||
      signature(draftMusicSync()) !== signature(appConfig.musicSync)
    )
  },
  get state(): SaveState {
    return state()
  }
}

export function resetDraft(): void {
  setDraftImageRoot(appConfig.imageRoot)
  setDraftNotesRoot(appConfig.notesRoot)
  setDraftJournalRoot(appConfig.journalRoot)
  setDraftMusicRoot(appConfig.musicRoot)
  setDraftMaxUpload(appConfig.maxUploadBytes)
  setDraftDownloadDir(appConfig.imagingDownloadDir)
  setDraftImageSync({ ...appConfig.imageSync })
  setDraftNotesSync({ ...appConfig.notesSync })
  setDraftJournalSync({ ...appConfig.journalSync })
  setDraftMusicSync({ ...appConfig.musicSync })
  setState('idle')
}

export function setImageRoot(path: string): void {
  setDraftImageRoot(path)
  setState('idle')
}

export function setNotesRoot(path: string): void {
  setDraftNotesRoot(path)
  setState('idle')
}

export function setJournalRoot(path: string): void {
  setDraftJournalRoot(path)
  setState('idle')
}

export function setMusicRoot(path: string): void {
  setDraftMusicRoot(path)
  setState('idle')
}

export function setMaxUploadMb(raw: string): void {
  const value = Number(raw)
  setDraftMaxUpload(Number.isFinite(value) && value > 0 ? Math.round(value * 1024 * 1024) : 2 * 1024 * 1024)
  setState('idle')
}

export function setDownloadDir(path: string): void {
  setDraftDownloadDir(path)
  setState('idle')
}

export function setSyncField<K extends keyof CosSyncConfig>(
  target: SyncTarget,
  key: K,
  value: CosSyncConfig[K]
): void {
  if (target === 'notes') setDraftNotesSync((current) => ({ ...current, [key]: value }))
  else if (target === 'journal') setDraftJournalSync((current) => ({ ...current, [key]: value }))
  else if (target === 'music') setDraftMusicSync((current) => ({ ...current, [key]: value }))
  else setDraftImageSync((current) => ({ ...current, [key]: value }))
  setState('idle')
}

let picking = false

async function pickInto(title: string, apply: (path: string) => void): Promise<void> {
  if (picking) return
  picking = true
  try {
    const picked = await bridge.library.pickFolder(title)
    if (picked) apply(picked)
  } catch {
    void 0
  } finally {
    picking = false
  }
}

export async function pickImageRoot(): Promise<void> {
  await pickInto('选择图库资源目录', setImageRoot)
}

export async function pickNotesRoot(): Promise<void> {
  await pickInto('选择知识仓库目录', setNotesRoot)
}

export async function pickJournalRoot(): Promise<void> {
  await pickInto('选择日记仓库目录', setJournalRoot)
}

export async function pickMusicRoot(): Promise<void> {
  await pickInto('选择音乐目录', setMusicRoot)
}

export async function pickDownloadDir(): Promise<void> {
  await pickInto('选择成品输出目录', setDownloadDir)
}

export function cancelDraft(): void {
  if (state() === 'saving') return
  resetDraft()
}

function trimmed(sync: CosSyncConfig): CosSyncConfig {
  return Object.fromEntries(
    Object.entries(sync).map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value])
  ) as CosSyncConfig
}

export async function commitDraft(): Promise<boolean> {
  if (state() === 'saving' || !settingsDraft.dirty) return state() !== 'saving'
  setState('saving')
  try {
    await saveAppConfig({
      image: {
        rootDir: draftImageRoot().trim(),
        maxUploadBytes: draftMaxUpload(),
        sync: trimmed(draftImageSync())
      },
      imaging: { downloadDir: draftDownloadDir().trim() },
      notes: { rootDir: draftNotesRoot().trim(), sync: trimmed(draftNotesSync()) },
      journal: { rootDir: draftJournalRoot().trim(), sync: trimmed(draftJournalSync()) },
      music: { rootDir: draftMusicRoot().trim(), sync: trimmed(draftMusicSync()) }
    })
    resetDraft()
    setState('saved')
    return true
  } catch {
    setState('error')
    return false
  }
}
