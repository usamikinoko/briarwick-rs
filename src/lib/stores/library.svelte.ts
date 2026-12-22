import { createSignal } from 'solid-js'
import type {
  LibraryActionResult,
  LibraryErrorCode,
  LibraryFolder,
  LibraryImage,
  LibraryLayout,
  LibraryListing,
  LibraryOutcome,
  LibrarySort,
  UploadCandidate
} from '@ipc/contract'
import { bridge } from '$lib/bridge'
import { appConfig } from '$lib/stores/app-config.svelte'
import { askCompress, type CompressDecision } from '$lib/stores/dialog.svelte'
import {
  dismissMessage,
  pushMessage,
  updateMessage,
  type MessageTone
} from '$lib/stores/message.svelte'
import { rememberUsage, usage } from '$lib/stores/usage.svelte'
import { formatFileSize } from '$lib/utils/format'

export type LibraryPhase = 'idle' | 'loading' | 'ready' | 'error'
export type { LibrarySort }

const NOTICE_MS = 3000
const CARD_COLUMNS = [7, 6, 5, 4] as const
const CARD_MIN = 2
const CARD_MAX = CARD_MIN + CARD_COLUMNS.length - 1
const SORT_ORDER: readonly LibrarySort[] = ['name-asc', 'name-desc', 'count-asc', 'count-desc']
const SORT_LABELS: Record<LibrarySort, string> = {
  'name-asc': '按名称正序',
  'name-desc': '按名称逆序',
  'count-asc': '按数量正序',
  'count-desc': '按数量逆序'
}

const [root, setRoot] = createSignal('')
const [listing, setListing] = createSignal<LibraryListing | null>(null)
const [phase, setPhase] = createSignal<LibraryPhase>('idle')
const [reason, setReason] = createSignal<LibraryErrorCode | null>(null)
const [sort, setSort] = createSignal<LibrarySort>('name-asc')
const [layout, setLayout] = createSignal<LibraryLayout>('grid')
const [cardSize, setCardSize] = createSignal(2)
const [treeOpen, setTreeOpen] = createSignal(true)
const [busy, setBusy] = createSignal(false)
const [rootListing, setRootListing] = createSignal<LibraryListing | null>(null)
const [children, setChildren] = createSignal<Record<string, readonly LibraryFolder[]>>({})
const [expanded, setExpanded] = createSignal<Record<string, boolean>>({})

let token = 0

function clampCardSize(value: number): number {
  const rounded = Number.isFinite(value) ? Math.round(value) : CARD_MIN
  return Math.min(Math.max(rounded, CARD_MIN), CARD_MAX)
}

function flash(message: string, tone: MessageTone = 'success'): void {
  pushMessage({ title: message, tone, duration: NOTICE_MS })
}

function failureText(code: LibraryErrorCode, detail?: string): string {
  if (detail === 'clipboard') return '剪贴板正被其他程序占用，请稍后再试'

  switch (code) {
    case 'no-root':
      return '还没有设置图像资源目录'
    case 'missing-root':
      return '目录不存在或无法访问'
    case 'outside-root':
      return '目录不在图像资源目录内'
    case 'invalid-name':
      return '名称不能为空，也不能包含 \\ / : * ? " < > |'
    case 'exists':
      return '同名项目已经存在'
    case 'no-image':
      return '剪贴板里没有图像'
    default:
      return '操作失败，请稍后重试'
  }
}

function byName(left: { name: string }, right: { name: string }): number {
  return left.name.localeCompare(right.name, 'zh-Hans-CN', { numeric: true, sensitivity: 'base' })
}

function folderComparator(mode: LibrarySort): (left: LibraryFolder, right: LibraryFolder) => number {
  switch (mode) {
    case 'name-desc':
      return (left, right) => byName(right, left)
    case 'count-asc':
      return (left, right) => left.imageCount - right.imageCount || byName(left, right)
    case 'count-desc':
      return (left, right) => right.imageCount - left.imageCount || byName(left, right)
    default:
      return byName
  }
}

function imageComparator(mode: LibrarySort): (left: LibraryImage, right: LibraryImage) => number {
  return mode.endsWith('desc') ? (left, right) => byName(right, left) : byName
}

const folderCache = new WeakMap<readonly LibraryFolder[], { mode: LibrarySort; list: LibraryFolder[] }>()
const imageCache = new WeakMap<readonly LibraryImage[], { mode: LibrarySort; list: LibraryImage[] }>()

function sortedFolders(items: readonly LibraryFolder[], mode: LibrarySort): LibraryFolder[] {
  const cached = folderCache.get(items)
  if (cached && cached.mode === mode) return cached.list

  const list = [...items].sort(folderComparator(mode))
  folderCache.set(items, { mode, list })
  return list
}

function sortedImages(items: readonly LibraryImage[], mode: LibrarySort): LibraryImage[] {
  const cached = imageCache.get(items)
  if (cached && cached.mode === mode) return cached.list

  const list = [...items].sort(imageComparator(mode))
  imageCache.set(items, { mode, list })
  return list
}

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

function nameOf(path: string): string {
  const normalized = path.replace(/[\\/]+$/, '')
  const index = Math.max(normalized.lastIndexOf('\\'), normalized.lastIndexOf('/'))
  return index >= 0 ? normalized.slice(index + 1) : normalized
}

const lowered = (path: string): string => path.replace(/[\\/]+$/, '').toLowerCase()

function isUnder(path: string, base: string): boolean {
  if (!path || !base) return false
  const current = lowered(path)
  const parent = lowered(base)
  return current === parent || current.startsWith(`${parent}${separatorOf(base)}`)
}

function rewritePath(path: string, base: string, next: string): string {
  const tail = path.slice(base.replace(/[\\/]+$/, '').length)
  return `${next}${tail}`
}

function relativeNames(base: string, target: string): string[] {
  const normalizedBase = base.replace(/[\\/]+$/, '')
  if (target.toLowerCase() === normalizedBase.toLowerCase()) return []
  const tail = target.slice(normalizedBase.length).replace(/^[\\/]+/, '')
  return tail.split(/[\\/]+/).filter(Boolean)
}

async function load(path: string, silent = false): Promise<LibraryOutcome | null> {
  const current = ++token
  if (!silent) setPhase('loading')

  try {
    const outcome = await bridge.library.listing(path)
    if (current !== token) return null

    if (!outcome.ok) {
      setListing(null)
      setReason(outcome.code)
      setPhase('error')
      return outcome
    }

    setListing(outcome.listing)
    setRoot(outcome.listing.rootDir)
    setReason(null)
    setPhase('ready')
    if (lowered(outcome.listing.path) === lowered(outcome.listing.rootDir)) {
      setRootListing(outcome.listing)
    }
    return outcome
  } catch {
    if (current === token) {
      setListing(null)
      setReason('failed')
      setPhase('error')
    }
    return null
  }
}

const childrenPending = new Map<string, Promise<void>>()

async function loadChildren(path: string): Promise<void> {
  const existing = childrenPending.get(path)
  if (existing) return existing
  const request = (async () => {
    try {
      const outcome = await bridge.library.listing(path)
      if (!outcome.ok) return
      setChildren((previous) => ({ ...previous, [path]: outcome.listing.folders }))
    } catch {
      return
    }
  })().finally(() => childrenPending.delete(path))
  childrenPending.set(path, request)
  return request
}

async function loadRootListing(): Promise<void> {
  try {
    const outcome = await bridge.library.listing(root())
    if (!outcome.ok) return
    setRootListing(outcome.listing)
  } catch {
    return
  }
}

function ancestorDirs(path: string): string[] {
  const dirs: string[] = []
  const base = root()
  let cursor = path.replace(/[\\/]+$/, '')

  while (cursor && isUnder(cursor, base)) {
    dirs.push(cursor)
    const parent = parentOf(cursor)
    if (lowered(parent) === lowered(cursor)) break
    cursor = parent
  }

  return dirs
}

async function refreshCounts(path: string): Promise<void> {
  const loadedChildren = children()
  const targets = new Set([path, ...ancestorDirs(path).filter((dir) => loadedChildren[dir])])
  await Promise.all([loadRootListing(), ...[...targets].map((dir) => loadChildren(dir))])
}

async function reveal(path: string): Promise<void> {
  const names = relativeNames(root(), path)
  let cursor = root()
  for (const name of names) {
    setExpanded((previous) => ({ ...previous, [cursor]: true }))
    if (!children()[cursor]) await loadChildren(cursor)
    cursor = joinPath(cursor, name)
  }
  setExpanded((previous) => ({ ...previous, [path]: previous[path] ?? false }))
}

function openPaths(): string[] {
  const current = expanded()
  return Object.keys(current).filter((path) => current[path])
}

async function syncTree(target: string): Promise<void> {
  const before = openPaths()
  setChildren({})
  setExpanded({})

  const outcome = await load(target)
  if (!outcome || !outcome.ok) await load(root())

  const resolved = listing()?.path ?? root()
  rememberUsage({ imageDir: resolved })
  await reveal(resolved)

  if (before.length > 0) {
    setExpanded((previous) => {
      const next = { ...previous }
      before.forEach((path) => {
        next[path] = true
      })
      return next
    })
  }

  const refreshTargets = [...new Set([root(), ...before, resolved])]
  await Promise.all([...refreshTargets.map(loadChildren), loadRootListing()])
}

export const library = {
  get root(): string {
    return root()
  },
  get rootName(): string {
    const value = root()
    return value ? (value.split(/[\\/]/).filter(Boolean).pop() ?? value) : ''
  },
  get rootImageCount(): number {
    const current = rootListing()
    if (!current) return 0
    return (
      current.images.length +
      current.folders.reduce((sum, folder) => sum + folder.imageCount, 0)
    )
  },
  get listing(): LibraryListing | null {
    return listing()
  },
  get phase(): LibraryPhase {
    return phase()
  },
  get reason(): LibraryErrorCode | null {
    return reason()
  },
  get sort(): LibrarySort {
    return sort()
  },
  get sortLabel(): string {
    return SORT_LABELS[sort()]
  },
  get cardSize(): number {
    return cardSize()
  },
  get columnTarget(): number {
    return CARD_COLUMNS[clampCardSize(cardSize()) - CARD_MIN] ?? CARD_COLUMNS[0]
  },
  get cardSizeLabel(): string {
    return `卡片尺寸 ${clampCardSize(cardSize()) - CARD_MIN + 1}/${CARD_COLUMNS.length}`
  },
  get layout(): LibraryLayout {
    return layout()
  },
  get canMasonry(): boolean {
    return phase() === 'ready' && (listing()?.folders.length ?? 0) === 0 && (listing()?.images.length ?? 0) > 0
  },
  get masonry(): boolean {
    return layout() === 'masonry' && this.canMasonry
  },
  get layoutLabel(): string {
    return layout() === 'masonry' ? '瀑布流展示' : '网格展示'
  },
  get treeOpen(): boolean {
    return treeOpen()
  },
  get busy(): boolean {
    return busy()
  },
  get children(): Record<string, readonly LibraryFolder[]> {
    return children()
  },
  get expanded(): Record<string, boolean> {
    return expanded()
  },
  get anyExpanded(): boolean {
    const current = expanded()
    const base = root()
    return Object.entries(current).some(([path, open]) => open && path !== base)
  },
  get currentPath(): string {
    return listing()?.path ?? ''
  },
  get covers(): readonly string[] {
    return listing()?.covers ?? []
  },
  get folders(): LibraryFolder[] {
    return sortedFolders(listing()?.folders ?? [], sort())
  },
  get images(): LibraryImage[] {
    return sortedImages(listing()?.images ?? [], sort())
  },
  get isEmpty(): boolean {
    return phase() === 'ready' && (listing()?.folders.length ?? 0) === 0 && (listing()?.images.length ?? 0) === 0
  },
  childrenOf(path: string): LibraryFolder[] {
    return sortedFolders(children()[path] ?? [], sort())
  },
  get crumbs(): { name: string; path: string }[] {
    const base = root()
    if (!base) return []
    const names = listing() ? relativeNames(base, listing()!.path) : []
    const trail = [{ name: this.rootName, path: base }]
    let cursor = base
    names.forEach((name) => {
      cursor = joinPath(cursor, name)
      trail.push({ name, path: cursor })
    })
    return trail
  }
}

let opening = false

export async function openLibrary(): Promise<void> {
  if (opening) return
  opening = true
  try {
    const configured = appConfig.imageRoot
    const previous = listing()
    const sameRoot = Boolean(previous && lowered(previous.rootDir) === lowered(configured))
    setRoot(configured)
    setSort(usage.sort)
    setLayout(usage.layout)
    setCardSize(clampCardSize(usage.cardSize))

    if (!configured) {
      setChildren({})
      setExpanded({})
      setListing(null)
      setReason('no-root')
      setPhase('error')
      return
    }

    const remembered = usage.imageDir
    const target = remembered && remembered.toLowerCase().startsWith(configured.toLowerCase()) ? remembered : configured
    if (sameRoot && previous && lowered(previous.path) === lowered(target)) {
      await load(target, true)
      const resolved = listing()?.path ?? configured
      void reveal(resolved)
      void loadRootListing()
      if (!children()[resolved]) void loadChildren(resolved)
      return
    }

    setChildren({})
    setExpanded({})
    const outcome = await load(target)
    if (outcome && !outcome.ok && target !== configured) {
      await load(configured)
    }

    const currentRootListing = rootListing()
    if (!currentRootListing || lowered(currentRootListing.path) !== lowered(configured)) {
      await loadRootListing()
    }

    const resolved = listing()?.path ?? configured
    await reveal(resolved)
    if (!children()[resolved]) await loadChildren(resolved)
  } finally {
    opening = false
  }
}

let navigating = false

export async function navigate(path: string): Promise<void> {
  if (!path || path === listing()?.path || navigating) return
  navigating = true
  try {
    const outcome = await load(path)
    if (!outcome || !outcome.ok) {
      flash(failureText(reason() ?? 'failed'), 'error')
      return
    }
    rememberUsage({ imageDir: path })
    await reveal(path)
  } finally {
    navigating = false
  }
}

export async function refresh(): Promise<void> {
  const current = listing()
  if (!current) {
    await openLibrary()
    return
  }
  await load(current.path, true)
}

let syncing = false

export async function syncCounts(): Promise<void> {
  const path = listing()?.path
  if (!path || syncing || navigating) return
  syncing = true
  try {
    await Promise.all([load(path, true), refreshCounts(path)])
  } finally {
    syncing = false
  }
}

async function perform<T extends LibraryActionResult>(
  run: () => Promise<T>
): Promise<T | null> {
  if (busy()) return null
  setBusy(true)
  try {
    const result = await run()
    if (!result.ok) flash(failureText(result.code, result.detail), 'error')
    return result
  } catch {
    flash(failureText('failed'), 'error')
    return null
  } finally {
    setBusy(false)
  }
}

export async function createFolderIn(dir: string, name: string): Promise<string | null> {
  if (busy()) return null
  let created: string | null = null

  setBusy(true)
  try {
    const outcome = await bridge.library.createFolder(dir, name)
    if (!outcome.ok) {
      flash(failureText(outcome.code, outcome.detail), 'error')
      return null
    }

    created = joinPath(dir, name.trim())
    if (lowered(dir) === lowered(listing()?.path ?? '')) {
      setListing(outcome.listing)
      setPhase('ready')
      setReason(null)
    }
    setChildren((previous) => ({ ...previous, [dir]: outcome.listing.folders }))
    flash('已新建目录')
    return created
  } catch {
    flash(failureText('failed'), 'error')
    return null
  } finally {
    setBusy(false)
  }
}

export async function renameFolder(path: string, name: string): Promise<boolean> {
  const result = await perform(() => bridge.library.renameFolder(path, name))
  if (!result?.ok) return false

  const next = joinPath(parentOf(path), name.trim())
  const currentPath = listing()?.path ?? ''
  const target = isUnder(currentPath, path) ? rewritePath(currentPath, path, next) : (currentPath || root())
  await syncTree(target)
  flash('已重命名')
  return true
}

export async function deleteFolder(path: string): Promise<boolean> {
  const result = await perform(() => bridge.library.deleteFolder(path))
  if (!result?.ok) return false

  const currentPath = listing()?.path ?? ''
  const target = isUnder(currentPath, path) ? parentOf(path) : (currentPath || root())
  await syncTree(target)
  flash('已移到回收站')
  return true
}

export async function moveFolder(source: string, targetDir: string): Promise<boolean> {
  const result = await perform(() => bridge.library.moveFolder(source, targetDir))
  if (!result?.ok) return false

  const next = joinPath(targetDir, nameOf(source))
  const currentPath = listing()?.path ?? ''
  const target = isUnder(currentPath, source)
    ? rewritePath(currentPath, source, next)
    : (currentPath || root())
  await syncTree(target)
  flash('已移动')
  return true
}

export async function renameImage(path: string, name: string): Promise<boolean> {
  const result = await perform(() => bridge.library.renameImage(path, name))
  if (!result?.ok) return false

  await syncTree(listing()?.path ?? root())
  flash('已重命名')
  return true
}

export async function deleteImage(path: string): Promise<boolean> {
  const result = await perform(() => bridge.library.deleteImage(path))
  if (!result?.ok) return false

  await syncTree(listing()?.path ?? root())
  flash('已移到回收站')
  return true
}

export async function copyImage(path: string): Promise<void> {
  const result = await perform(() => bridge.library.copyImage(path))
  if (result?.ok) flash('已复制到剪贴板')
}

export async function moveImage(path: string, targetDir: string): Promise<boolean> {
  const result = await perform(() => bridge.library.moveImage(path, targetDir))
  if (!result?.ok) return false

  await syncTree(listing()?.path ?? root())
  flash('已移动到目标目录')
  return true
}

interface ImportJob {
  readonly kind: 'upload' | 'paste'
  readonly dir: string
  readonly files: readonly UploadCandidate[]
  readonly compress: boolean
  readonly meta?: string
}

const importQueue: ImportJob[] = []
let drainingImports = false
let openingImport = false

function enqueueImport(job: ImportJob): void {
  importQueue.push(job)
  void drainImports()
}

async function drainImports(): Promise<void> {
  if (drainingImports) return
  drainingImports = true
  try {
    while (importQueue.length > 0) {
      const job = importQueue.shift() as ImportJob
      await runImport(job)
    }
  } finally {
    drainingImports = false
  }
}

async function runImport(job: ImportJob): Promise<void> {
  const messageId = pushMessage({
    title: job.compress ? '正在压缩图像' : '正在导入图像',
    description: job.meta ?? '准备中…',
    progress: 0,
    duration: 0,
    timing: true
  })

  let stopped = false
  const unsubscribe = bridge.library.onImportProgress((progress) => {
    if (stopped) return
    const done = progress.current
      ? Math.min(progress.done + 1, progress.total)
      : progress.done
    const ratio =
      typeof progress.percent === 'number'
        ? progress.percent / 100
        : progress.total > 0
          ? progress.done / progress.total
          : 0
    const description =
      progress.total <= 1
        ? (job.meta ?? progress.current ?? (job.compress ? '压缩中…' : '导入中…'))
        : job.compress
          ? `压缩 ${done}/${progress.total}${progress.current ? ` · ${progress.current}` : ''}`
          : `导入 ${done}/${progress.total}${progress.current ? ` · ${progress.current}` : ''}`
    updateMessage(messageId, {
      progress: Math.min(Math.max(ratio, 0), 1),
      description
    })
  })

  try {
    const outcome =
      job.kind === 'upload'
        ? await bridge.library.importUpload(job.dir, job.files, { compress: job.compress })
        : await bridge.library.importPaste(job.dir, { compress: job.compress })

    stopped = true
    unsubscribe()

    if (!outcome.ok) {
      dismissMessage(messageId)
      flash(failureText(outcome.code, outcome.detail), 'error')
      return
    }

    updateMessage(messageId, {
      title: job.compress ? '压缩完成' : '导入完成',
      description: '',
      tone: 'success',
      progress: 1,
      timing: false,
      duration: 4000
    })

    const current = listing()
    if (current && lowered(current.path) === lowered(outcome.listing.path)) {
      setListing(outcome.listing)
    }
    setPhase('ready')
    setReason(null)
    void refreshCounts(job.dir)
  } catch {
    stopped = true
    unsubscribe()
    dismissMessage(messageId)
    flash(failureText('failed'), 'error')
  }
}

export async function uploadImages(): Promise<void> {
  const current = listing()
  if (!current || openingImport) return

  openingImport = true
  try {
    const preview = await bridge.library.uploadPreview(current.path)
    if (preview.canceled || !preview.files || preview.files.length === 0) return

    const limit = appConfig.maxUploadBytes
    const oversizedFiles = preview.files.filter((file) => file.size > limit)
    const oversized = oversizedFiles.length
    const oversizedSize = oversizedFiles.reduce((sum, file) => sum + file.size, 0)
    const decision =
      oversized > 0
        ? await confirmCompress(oversized, limit, { size: oversizedSize })
        : 'original'
    if (decision === 'abort') return

    enqueueImport({
      kind: 'upload',
      dir: preview.dir ?? current.path,
      files: preview.files,
      compress: decision === 'compress'
    })
  } catch {
    flash(failureText('failed'), 'error')
  } finally {
    openingImport = false
  }
}

export async function pasteImage(): Promise<void> {
  const current = listing()
  if (!current || openingImport) return

  openingImport = true
  try {
    const preview = await bridge.library.pastePreview()
    if (!preview.ok) {
      flash(failureText(preview.code), 'error')
      return
    }

    const limit = appConfig.maxUploadBytes
    const oversized = preview.size > limit
    const decision = oversized
      ? await confirmCompress(1, limit, {
          size: preview.size,
          width: preview.width,
          height: preview.height
        })
      : 'original'
    if (decision === 'abort') return

    const dimensions =
      preview.width && preview.height ? `${preview.width} × ${preview.height}` : ''
    const meta = [dimensions, formatFileSize(preview.size)].filter(Boolean).join(' · ')
    enqueueImport({
      kind: 'paste',
      dir: current.path,
      files: [],
      compress: decision === 'compress',
      meta
    })
  } catch {
    flash(failureText('failed'), 'error')
  } finally {
    openingImport = false
  }
}

async function confirmCompress(
  oversizedCount: number,
  limit: number,
  info?: { size?: number; width?: number; height?: number }
): Promise<CompressDecision> {
  return askCompress({
    title: '图像体积超出上限',
    message:
      oversizedCount > 1
        ? `有 ${oversizedCount} 张图像超过 ${formatFileSize(limit)} 上限`
        : `图像体积超过 ${formatFileSize(limit)} 上限`,
    count: oversizedCount,
    limit,
    size: info?.size,
    width: info?.width,
    height: info?.height
  })
}

export function cycleSort(): void {
  const index = SORT_ORDER.indexOf(sort())
  setSort(SORT_ORDER[(index + 1) % SORT_ORDER.length])
  rememberUsage({ sort: sort() })
}

export function cycleCardSize(): void {
  const current = clampCardSize(cardSize())
  const next = current >= CARD_MAX ? CARD_MIN : current + 1
  setCardSize(next)
  rememberUsage({ cardSize: next })
}

export function toggleLayout(): void {
  setLayout(layout() === 'masonry' ? 'grid' : 'masonry')
  rememberUsage({ layout: layout() })
}

export function toggleTree(): void {
  setTreeOpen((open) => !open)
}

const coverPending = new Set<string>()

export async function toggleFolderCover(folder: string, image: string): Promise<void> {
  const key = `${lowered(folder)}|${lowered(image)}`
  if (coverPending.has(key)) return
  coverPending.add(key)
  try {
    const covers = await bridge.library.toggleFolderCover(folder, image)
    const current = listing()
    if (current && lowered(current.path) === lowered(folder)) {
      setListing({ ...current, covers })
    }
  } catch {
    flash('设置目录封面失败', 'error')
  } finally {
    coverPending.delete(key)
  }
}

export async function expandAll(): Promise<void> {
  if (!root()) return

  const next: Record<string, boolean> = {}
  const queue: string[] = [root()]

  while (queue.length > 0) {
    const dir = queue.shift() as string
    next[dir] = true
    if (!children()[dir]) await loadChildren(dir)
    for (const folder of children()[dir] ?? []) {
      if (folder.folderCount > 0) queue.push(folder.path)
    }
  }

  setExpanded(next)
}

export function collapseAll(): void {
  setExpanded({})
}

let expandPending = false

export async function toggleExpandAll(): Promise<void> {
  if (expandPending) return
  expandPending = true
  try {
    if (library.anyExpanded) {
      collapseAll()
      return
    }
    await expandAll()
  } finally {
    expandPending = false
  }
}

export async function toggleExpand(path: string): Promise<void> {
  const next = !expanded()[path]
  setExpanded((previous) => ({ ...previous, [path]: next }))
  if (next && !children()[path]) await loadChildren(path)
}
