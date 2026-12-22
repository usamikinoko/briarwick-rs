import { invoke } from '@tauri-apps/api/core'
import { listen, type UnlistenFn } from '@tauri-apps/api/event'
import type {
  AppConfig,
  AppConfigPatch,
  BriarwickBridge,
  ChangelogDay,
  DashboardSummary,
  ImageDownloadResult,
  ImportOptions,
  ImportProgress,
  LibraryActionResult,
  LibraryOutcome,
  LogEntry,
  LogPruneResult,
  LogReport,
  MemorySnapshot,
  MusicBridge,
  MusicTreeResult,
  NoteImageResult,
  NotePruneResult,
  NoteReadResult,
  NotesBridge,
  NoteScope,
  NoteTreeResult,
  NoteWriteResult,
  PastePreview,
  PastebinDeleteResult,
  PastebinDraft,
  PastebinEntry,
  PastebinPatch,
  PastebinResult,
  SyncProgress,
  SyncResult,
  SyncScope,
  UploadCandidate,
  UploadPreview,
  UsageState,
  WindowState
} from '@ipc/contract'

function listenEvent<T>(name: string, listener: (payload: T) => void): () => void {
  let disposed = false
  let unlisten: UnlistenFn | undefined
  void listen<T>(name, (event) => listener(event.payload)).then((release) => {
    if (disposed) release()
    else unlisten = release
  })
  return () => {
    disposed = true
    unlisten?.()
  }
}

function toBytes(input: ArrayBuffer | Uint8Array): Uint8Array {
  return input instanceof Uint8Array ? input : new Uint8Array(input)
}

function bytesToBase64(input: ArrayBuffer | Uint8Array): string {
  const bytes = toBytes(input)
  let binary = ''
  const chunk = 0x8000
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk))
  }
  return btoa(binary)
}

function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  return bytes
}

function notesBridge(scope: NoteScope): NotesBridge {
  return {
    tree: () => invoke<NoteTreeResult>('notes_tree', { scope }),
    read: (path) => invoke<NoteReadResult>('notes_read', { scope, path }),
    write: (path, content) => invoke<NoteWriteResult>('notes_write', { scope, path, content }),
    create: (dirPath, name, kind) =>
      invoke<NoteTreeResult>('notes_create', { scope, dirPath, name, kind }),
    rename: (path, name) => invoke<NoteTreeResult>('notes_rename', { scope, path, name }),
    remove: (path) => invoke<NoteTreeResult>('notes_delete', { scope, path }),
    move: (path, targetDir) => invoke<NoteTreeResult>('notes_move', { scope, path, targetDir }),
    reveal: (path) => invoke<void>('notes_show', { scope, path }),
    pasteImage: (bytes) =>
      invoke<NoteImageResult>('notes_paste_image', { scope, data: bytesToBase64(bytes) }),
    pruneAttachments: (dryRun) =>
      invoke<NotePruneResult>('notes_prune_attachments', { scope, dryRun })
  }
}

const musicBridge: MusicBridge = {
  tree: () => invoke<MusicTreeResult>('music_tree'),
  create: (dirPath, name) => invoke<MusicTreeResult>('music_create', { dirPath, name }),
  rename: (path, name) => invoke<MusicTreeResult>('music_rename', { path, name }),
  remove: (path) => invoke<MusicTreeResult>('music_delete', { path }),
  move: (path, targetDir) => invoke<MusicTreeResult>('music_move', { path, targetDir }),
  reveal: (path) => invoke<void>('music_show', { path })
}

export function startWindowDrag(): void {
  void invoke<void>('window_start_dragging')
}

export const bridge: BriarwickBridge = {
  window: {
    minimize: () => void invoke<void>('window_minimize'),
    close: () => void invoke<void>('window_close'),
    getState: () => invoke<WindowState>('window_get_state'),
    toggleFullscreen: () => invoke<WindowState>('window_toggle_fullscreen'),
    toggleMaximize: () => invoke<void>('window_toggle_maximize'),
    onStateChange: (listener) => listenEvent('window-state-changed', listener),
    onFlushRequest: (listener) => listenEvent('window-flush-request', listener),
    flushComplete: () => void invoke<void>('window_flush_complete')
  },
  system: {
    readMemory: () => invoke<MemorySnapshot>('system_memory'),
    openExternal: (url) => invoke<void>('system_open_external', { url }),
    dataDir: () => invoke<string>('system_data_dir'),
    openDataDir: () => invoke<void>('system_open_data_dir')
  },
  app: {
    getConfig: () => invoke<AppConfig>('app_config_get'),
    updateConfig: (patch: AppConfigPatch) => invoke<AppConfig>('app_config_update', { patch }),
    onConfigChange: (listener) => listenEvent('app-config-changed', listener),
    getChangelog: () => invoke<readonly ChangelogDay[]>('app_changelog_get')
  },
  usage: {
    read: () => invoke<UsageState>('usage_read'),
    save: (state) => invoke('usage_save', { state })
  },
  library: {
    listing: (path) => invoke<LibraryOutcome>('library_listing', { path }),
    createFolder: (path, name) => invoke<LibraryOutcome>('library_create_folder', { path, name }),
    renameFolder: (path, name) =>
      invoke<LibraryActionResult>('library_rename_folder', { path, name }),
    deleteFolder: (path) => invoke<LibraryActionResult>('library_delete_folder', { path }),
    moveFolder: (path, targetDir) =>
      invoke<LibraryActionResult>('library_move_folder', { path, targetDir }),
    renameImage: (path, name) =>
      invoke<LibraryActionResult>('library_rename_image', { path, name }),
    deleteImage: (path) => invoke<LibraryActionResult>('library_delete_image', { path }),
    moveImage: (path, targetDir) =>
      invoke<LibraryActionResult>('library_move_image', { path, targetDir }),
    copyImage: (path) => invoke<LibraryActionResult>('library_copy_image', { path }),
    showInFolder: (path) => invoke<void>('library_show_in_folder', { path }),
    upload: async (path) => {
      const preview = await invoke<UploadPreview>('library_upload_preview', { path })
      if (preview.canceled) return { ok: false, code: 'failed' }
      return invoke<LibraryOutcome>('library_upload', {
        path: preview.dir,
        files: preview.files,
        options: { compress: false }
      })
    },
    uploadPreview: (path) => invoke<UploadPreview>('library_upload_preview', { path }),
    paste: (path) =>
      invoke<LibraryOutcome>('library_paste', { path, options: { compress: false } }),
    pastePreview: () => invoke<PastePreview>('library_paste_preview'),
    importUpload: (dir, files: readonly UploadCandidate[], options: ImportOptions) =>
      invoke<LibraryOutcome>('library_upload', { path: dir, files, options }),
    importPaste: (dir, options: ImportOptions) =>
      invoke<LibraryOutcome>('library_paste', { path: dir, options }),
    onImportProgress: (listener) => listenEvent<ImportProgress>('library-import-progress', listener),
    pickFolder: (title) => invoke<string | null>('library_pick_folder', { title }),
    toggleFolderCover: (folder, image) =>
      invoke<readonly string[]>('library_toggle_folder_cover', { folder, image })
  },
  imaging: {
    copyImage: (bytes) => invoke<boolean>('imaging_copy', { data: bytesToBase64(bytes) }),
    pasteImage: async () => {
      const encoded = await invoke<string | null>('imaging_paste')
      return encoded ? base64ToBytes(encoded) : null
    },
    copySource: (input) => invoke<boolean>('imaging_copy_source', { input }),
    saveImage: (bytes, ext) =>
      invoke<ImageDownloadResult>('imaging_save', { data: bytesToBase64(bytes), ext })
  },
  pastebin: {
    list: () => invoke<readonly PastebinEntry[]>('pastebin_list'),
    create: (draft: PastebinDraft) => invoke<PastebinResult>('pastebin_create', { draft }),
    update: (id, patch: PastebinPatch) => invoke<PastebinResult>('pastebin_update', { id, patch }),
    remove: (id) => invoke<PastebinDeleteResult>('pastebin_delete', { id }),
    copy: (text) => invoke<void>('pastebin_copy', { text })
  },
  notes: notesBridge('notes'),
  journal: notesBridge('journal'),
  music: musicBridge,
  logs: {
    read: () => invoke<readonly LogEntry[]>('logs_read'),
    report: (input: LogReport) => void invoke<void>('logs_report', { input }).catch(() => undefined),
    onEntry: (listener) => listenEvent<LogEntry>('log-entry', listener),
    prune: () => invoke<LogPruneResult>('logs_prune')
  },
  sync: {
    start: (scope?: SyncScope) => invoke<SyncResult>('sync_start', { scope }),
    cancel: (scope?: SyncScope) => void invoke<void>('sync_cancel', { scope }),
    onProgress: (listener) => listenEvent<SyncProgress>('sync-progress', listener)
  },
  dashboard: {
    summary: () => invoke<DashboardSummary>('dashboard_summary'),
    collect: () => invoke<DashboardSummary>('dashboard_collect')
  },
}
