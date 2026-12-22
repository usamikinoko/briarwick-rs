import { createSignal } from 'solid-js'
import type { AppConfig, AppConfigPatch, CosSyncConfig } from '@ipc/contract'
import { bridge } from '$lib/bridge'

const EMPTY_SYNC: CosSyncConfig = {
  endpoint: '',
  region: '',
  bucket: '',
  accessKeyId: '',
  secretAccessKey: '',
  remotePrefix: '',
  forcePathStyle: false,
  generateFolderObject: false,
  concurrency: 5,
  skipSizeLargerThan: -1,
  deleteRemote: false,
  protectModifyPercentage: 100
}

const FALLBACK: AppConfig = {
  name: 'Briarwick',
  version: '0.0.1',
  window: { maximize: true },
  image: { rootDir: '', maxUploadBytes: 2 * 1024 * 1024, sync: EMPTY_SYNC },
  imaging: { downloadDir: '' },
  notes: { rootDir: '', sync: EMPTY_SYNC },
  journal: { rootDir: '', sync: EMPTY_SYNC },
  music: { rootDir: '', sync: EMPTY_SYNC }
}

const [current, setCurrent] = createSignal<AppConfig>(FALLBACK)

export const appConfig = {
  get name(): string {
    return current().name
  },
  get version(): string {
    return current().version
  },
  get maximize(): boolean {
    return current().window.maximize
  },
  get imageRoot(): string {
    return current().image.rootDir
  },
  get maxUploadBytes(): number {
    return current().image.maxUploadBytes
  },
  get imagingDownloadDir(): string {
    return current().imaging.downloadDir
  },
  get notesRoot(): string {
    return current().notes.rootDir
  },
  get journalRoot(): string {
    return current().journal.rootDir
  },
  get musicRoot(): string {
    return current().music.rootDir
  },
  get imageSync(): CosSyncConfig {
    return current().image.sync
  },
  get notesSync(): CosSyncConfig {
    return current().notes.sync
  },
  get journalSync(): CosSyncConfig {
    return current().journal.sync
  },
  get musicSync(): CosSyncConfig {
    return current().music.sync
  }
}

export async function bindAppConfig(): Promise<void> {
  bridge.app.onConfigChange((config) => setCurrent(config))
  try {
    setCurrent(await bridge.app.getConfig())
  } catch {
    // fallback stays
  }
}

export async function saveAppConfig(patch: AppConfigPatch): Promise<void> {
  setCurrent(await bridge.app.updateConfig(patch))
}
