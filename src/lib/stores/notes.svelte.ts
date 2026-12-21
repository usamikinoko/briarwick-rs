import { createSignal } from 'solid-js'
import type {
  NoteErrorCode,
  NoteNode,
  NoteScope,
  NotesBridge,
  NoteSortMode,
  NoteTree,
  NoteTreeResult
} from '@ipc/contract'
import { bridge } from '$lib/bridge'
import { appConfig } from '$lib/stores/app-config.svelte'
import { askConfirm } from '$lib/stores/dialog.svelte'
import { pushMessage, type MessageTone } from '$lib/stores/message.svelte'
import { preference, rememberUsage } from '$lib/stores/usage.svelte'

export type NoteSort = NoteSortMode

export type NotePhase = 'idle' | 'loading' | 'ready' | 'error'

export interface NoteTab {
  readonly path: string
  readonly name: string
  content: string
  saved: string
}

export interface NotesSource {
  readonly api: NotesBridge
  readonly root: () => string
  readonly scope: NoteScope
  readonly label: string
}

export interface NotesStore {
  readonly label: string
  readonly scope: NoteScope
  readonly root: string
  readonly rootName: string
  readonly nodes: NoteNode[]
  readonly phase: NotePhase
  readonly reason: NoteErrorCode | null
  readonly sortLabel: string
  readonly expanded: Record<string, boolean>
  readonly selected: string | null
  readonly tabs: NoteTab[]
  readonly activePath: string | null
  readonly activeTab: NoteTab | null
  readonly targetDir: string
  readonly anyExpanded: boolean
  isDirty(path: string): boolean
  childrenOf(node: NoteNode): NoteNode[]
  toggleExpand(path: string): void
  toggleExpandAll(): void
  cycleSort(): void
  select(path: string | null): void
  load(): Promise<void>
  reload(): Promise<void>
  refresh(): Promise<void>
  expandDir(path: string): void
  open(path: string): Promise<void>
  activate(path: string): void
  close(path: string): Promise<void>
  setContent(path: string, content: string): void
  save(path: string): Promise<boolean>
  create(name: string, kind: 'folder' | 'file', dir?: string): Promise<void>
  rename(node: NoteNode, name: string): Promise<void>
  remove(node: NoteNode): Promise<void>
  move(node: NoteNode, targetDir: string): Promise<boolean>
  reveal(path: string): Promise<void>
  moveTab(path: string, index: number): void
  pasteImage(bytes: ArrayBuffer): Promise<string | null>
  restoreTabs(): Promise<void>
}

const NOTICE_MS = 3000
const SORT_ORDER: readonly NoteSort[] = ['name-asc', 'name-desc']
const SORT_LABELS: Record<NoteSort, string> = { 'name-asc': '按名称正序', 'name-desc': '按名称逆序' }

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

export function displayName(name: string): string {
  return /\.md$/i.test(name) ? name.slice(0, -3) : name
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

function sortNodes(nodes: readonly NoteNode[], mode: NoteSort): NoteNode[] {
  const direction = mode === 'name-desc' ? -1 : 1
  return [...nodes].sort((left, right) => {
    if (left.kind !== right.kind) return left.kind === 'folder' ? -1 : 1
    return (
      direction *
      left.name.localeCompare(right.name, 'zh-Hans-CN', { numeric: true, sensitivity: 'base' })
    )
  })
}

const sortedCache = new WeakMap<readonly NoteNode[], { mode: NoteSort; list: NoteNode[] }>()

function sortedNodes(nodes: readonly NoteNode[], mode: NoteSort): NoteNode[] {
  const cached = sortedCache.get(nodes)
  if (cached && cached.mode === mode) return cached.list

  const list = sortNodes(nodes, mode)
  sortedCache.set(nodes, { mode, list })
  return list
}

function findNode(nodes: readonly NoteNode[], path: string): NoteNode | null {
  for (const node of nodes) {
    if (lowered(node.path) === lowered(path)) return node
    if (node.children) {
      const hit = findNode(node.children, path)
      if (hit) return hit
    }
  }
  return null
}

function patchWords(
  nodes: readonly NoteNode[],
  path: string,
  words: number
): { nodes: NoteNode[]; delta: number } | null {
  let hit = false
  let delta = 0

  const next = nodes.map((node) => {
    if (node.kind === 'file' && lowered(node.path) === lowered(path)) {
      hit = true
      delta = words - (node.words ?? 0)
      return delta === 0 ? node : { ...node, words }
    }

    if (!node.children) return node
    const child = patchWords(node.children, path, words)
    if (!child) return node

    hit = true
    delta = child.delta
    if (child.delta === 0) return node
    return { ...node, children: child.nodes, words: (node.words ?? 0) + child.delta }
  })

  return hit ? { nodes: next, delta } : null
}

function createNotesStore(source: NotesSource): NotesStore {
  const [tree, setTree] = createSignal<NoteTree | null>(null)
  const [phase, setPhase] = createSignal<NotePhase>('idle')
  const [reason, setReason] = createSignal<NoteErrorCode | null>(null)
  const [sort, setSort] = createSignal<NoteSort>(
    source.scope === 'notes' ? preference.notesSort : preference.journalSort
  )
  const [expanded, setExpanded] = createSignal<Record<string, boolean>>({})
  const [selected, setSelected] = createSignal<string | null>(null)
  const [tabs, setTabs] = createSignal<NoteTab[]>([])
  const [activePath, setActivePath] = createSignal<string | null>(null)
  let loadedRoot = ''
  let savedTabs = ''
  let restoring = false
  let restored = false
  let loadToken = 0
  let mutating = false
  let pasting = false
  let revealing = false
  const saving = new Set<string>()
  const opening = new Set<string>()
  const closing = new Set<string>()

  function tabAt(path: string): NoteTab | undefined {
    return tabs().find((tab) => tab.path === path)
  }

  function commitTabs(next: NoteTab[]): void {
    setTabs(next)
    rememberTabs()
  }

  function rememberTabs(): void {
    if (restoring || !restored) return

    const current = tabs()
    const active = activePath()
    const paths = current.map((tab) => tab.path)
    const fingerprint = `${active ?? ''}\n${paths.join('\n')}`
    if (fingerprint === savedTabs) return

    savedTabs = fingerprint
    rememberUsage(
      source.scope === 'notes'
        ? { notesTabs: paths, notesActive: active ?? '' }
        : { journalTabs: paths, journalActive: active ?? '' }
    )
  }

  function focus(path: string | null): void {
    setActivePath(path)
    rememberTabs()
  }

  function flash(message: string, tone: MessageTone = 'success'): void {
    pushMessage({ title: message, tone, duration: NOTICE_MS })
  }

  function failureText(code: NoteErrorCode): string {
    switch (code) {
      case 'no-root':
        return `还没有设置${source.label}目录`
      case 'missing-root':
        return '目录或文件不存在'
      case 'outside-root':
        return `路径不在${source.label}目录内`
      case 'invalid-name':
        return '名称不能为空，也不能包含 \\ / : * ? " < > |'
      case 'exists':
        return '同名项目已经存在'
      case 'too-large':
        return '文件太大，编辑器打不开'
      default:
        return '操作失败，请稍后重试'
    }
  }

  function applyTree(result: NoteTreeResult): boolean {
    if (!result.ok) {
      flash(failureText(result.code), 'error')
      return false
    }
    setTree(result.tree)
    setPhase('ready')
    setReason(null)
    return true
  }

  function relocateTabs(from: string, to: string, isFolder: boolean): void {
    commitTabs(
      tabs().map((tab) => {
        if (isFolder ? isUnder(tab.path, from) : lowered(tab.path) === lowered(from)) {
          const path = isFolder ? rewritePath(tab.path, from, to) : to
          return { ...tab, path, name: displayName(baseNameOf(path)) }
        }
        return tab
      })
    )

    const active = activePath()
    if (active && (isFolder ? isUnder(active, from) : lowered(active) === lowered(from))) {
      focus(isFolder ? rewritePath(active, from, to) : to)
    }
  }

  function dropTabs(removed: string): void {
    const gone = tabs()
      .filter((tab) => isUnder(tab.path, removed))
      .map((tab) => tab.path)
    if (gone.length === 0) return

    commitTabs(tabs().filter((tab) => !gone.includes(tab.path)))
    const active = activePath()
    if (active && gone.includes(active)) {
      const current = tabs()
      focus(current[current.length - 1]?.path ?? null)
    }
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
    const walk = (nodes: readonly NoteNode[]): void => {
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
    const index = SORT_ORDER.indexOf(sort())
    const next = SORT_ORDER[(index + 1) % SORT_ORDER.length]
    setSort(next)
    rememberUsage(source.scope === 'notes' ? { notesSort: next } : { journalSort: next })
  }

  async function load(): Promise<void> {
    const token = (loadToken += 1)
    setPhase('loading')
    if (!source.root()) {
      setTree(null)
      setReason('no-root')
      setPhase('error')
      return
    }

    try {
      const result = await source.api.tree()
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
      await restoreTabs()
    } catch {
      if (token !== loadToken) return
      setTree(null)
      setReason('failed')
      setPhase('error')
    }
  }

  async function reload(): Promise<void> {
    const root = source.root()
    if (lowered(root) !== lowered(loadedRoot)) {
      loadedRoot = root
      commitTabs([])
      focus(null)
      setSelected(null)
      setExpanded({})
    }
    await load()
  }

  async function refresh(): Promise<void> {
    if (phase() === 'loading') return
    await reload()
    if (phase() === 'ready') flash('目录已刷新')
    else flash(failureText(reason() ?? 'failed'), 'error')
  }

  function expandDir(path: string): void {
    if (expanded()[path]) return
    setExpanded((current) => ({ ...current, [path]: true }))
  }

  async function readTab(path: string): Promise<{ tab: NoteTab } | { code: NoteErrorCode }> {
    try {
      const result = await source.api.read(path)
      if (!result.ok) return { code: result.code }

      const tab: NoteTab = {
        path,
        name: displayName(baseNameOf(path)),
        content: result.document.content,
        saved: result.document.content
      }
      commitTabs([...tabs(), tab])
      return { tab }
    } catch {
      return { code: 'failed' }
    }
  }

  async function restoreTabs(): Promise<void> {
    if (restored) return
    restored = true

    const paths = source.scope === 'notes' ? preference.notesTabs : preference.journalTabs
    const wanted = source.scope === 'notes' ? preference.notesActive : preference.journalActive
    if (paths.length === 0) return

    restoring = true
    try {
      for (const path of paths) {
        if (!tabAt(path)) await readTab(path)
      }
    } finally {
      restoring = false
    }

    const current = tabs()
    const target = wanted && tabAt(wanted) ? wanted : (current[current.length - 1]?.path ?? null)
    focus(target)
  }

  async function open(path: string): Promise<void> {
    const existing = tabs().find((tab) => lowered(tab.path) === lowered(path))
    if (existing) {
      focus(existing.path)
      return
    }

    const key = lowered(path)
    if (opening.has(key)) return
    opening.add(key)
    try {
      const result = await readTab(path)
      if ('tab' in result) focus(result.tab.path)
      else flash(failureText(result.code), 'error')
    } finally {
      opening.delete(key)
    }
  }

  async function close(path: string): Promise<void> {
    const key = lowered(path)
    if (closing.has(key)) return
    const tab = tabAt(path)
    if (!tab) return

    closing.add(key)
    try {
      if (tab.content !== tab.saved) {
        const confirmed = await askConfirm({
          title: '关闭未保存的笔记',
          message: `「${tab.name}」还有未保存的改动，关闭后这些改动会丢失。`,
          confirmText: '仍然关闭',
          danger: true
        })
        if (!confirmed) return
      }

      if (!tabAt(path)) return
      const current = tabs()
      const index = current.findIndex((item) => item.path === path)
      commitTabs(current.filter((item) => item.path !== path))
      if (activePath() === path) {
        const next = tabs()
        focus(next[Math.min(index, next.length - 1)]?.path ?? null)
      }
    } finally {
      closing.delete(key)
    }
  }

  function setContent(path: string, content: string): void {
    setTabs((current) => {
      let changed = false
      const next = current.map((tab) => {
        if (tab.path !== path || tab.content === content) return tab
        changed = true
        return { ...tab, content }
      })
      return changed ? next : current
    })
  }

  async function save(path: string): Promise<boolean> {
    const tab = tabAt(path)
    if (!tab) return false
    if (tab.content === tab.saved) return true
    if (saving.has(path)) return false

    const content = tab.content
    saving.add(path)
    try {
      const result = await source.api.write(path, content)
      if (!result.ok) {
        flash(failureText(result.code), 'error')
        return false
      }
      setTabs((current) =>
        current.map((item) => (item.path === path ? { ...item, saved: content } : item))
      )
      const currentTree = tree()
      if (currentTree) {
        const patched = patchWords(currentTree.nodes, path, result.words)
        if (patched && patched.delta !== 0) {
          setTree({ rootDir: currentTree.rootDir, nodes: patched.nodes })
        }
      }
      return true
    } catch {
      flash('保存失败，请检查文件是否可写', 'error')
      return false
    } finally {
      saving.delete(path)
    }
  }

  async function create(name: string, kind: 'folder' | 'file', dir?: string): Promise<void> {
    const target = dir || targetDir()
    if (!target || mutating) return
    mutating = true
    try {
      const result = await source.api.create(target, name, kind)
      if (!applyTree(result)) return

      setExpanded((current) => ({ ...current, [target]: true }))
      const created = joinPath(target, kind === 'file' && !/\.md$/i.test(name) ? `${name}.md` : name)
      setSelected(created)
      if (kind === 'file') await open(created)
      flash(kind === 'file' ? '已新建笔记' : '已新建目录')
    } catch {
      flash('新建失败', 'error')
    } finally {
      mutating = false
    }
  }

  async function rename(node: NoteNode, name: string): Promise<void> {
    if (mutating) return
    mutating = true
    try {
      const result = await source.api.rename(node.path, name)
      if (!applyTree(result)) return

      const isFile = node.kind === 'file'
      const finalName = isFile && !/\.md$/i.test(name) ? `${name}.md` : name
      const next = joinPath(parentOf(node.path), finalName)
      relocateTabs(node.path, next, !isFile)
      if (lowered(selected() ?? '') === lowered(node.path)) setSelected(next)
      flash('已重命名')
    } catch {
      flash('重命名失败', 'error')
    } finally {
      mutating = false
    }
  }

  async function remove(node: NoteNode): Promise<void> {
    if (mutating) return
    mutating = true
    try {
      const result = await source.api.remove(node.path)
      if (!applyTree(result)) return

      dropTabs(node.path)
      const marked = selected()
      if (marked && isUnder(marked, node.path)) setSelected(null)
      flash('已移到回收站')
    } catch {
      flash('删除失败', 'error')
    } finally {
      mutating = false
    }
  }

  async function reveal(path: string): Promise<void> {
    if (revealing) return
    revealing = true
    try {
      await source.api.reveal(path)
    } catch {
      flash('无法打开资源管理器', 'error')
    } finally {
      revealing = false
    }
  }

  function moveTab(path: string, index: number): void {
    const current = tabs()
    const from = current.findIndex((tab) => tab.path === path)
    if (from < 0) return

    const to = Math.min(Math.max(index, 0), current.length - 1)
    if (from === to) return

    const next = [...current]
    const [moved] = next.splice(from, 1)
    if (moved) next.splice(to, 0, moved)
    commitTabs(next)
  }

  async function pasteImage(bytes: ArrayBuffer): Promise<string | null> {
    if (pasting) return null
    pasting = true
    try {
      const result = await source.api.pasteImage(bytes)
      if (!result.ok) {
        flash(result.detail ?? failureText(result.code), 'error')
        return null
      }
      return result.path
    } catch {
      flash('图像保存失败', 'error')
      return null
    } finally {
      pasting = false
    }
  }

  async function move(node: NoteNode, targetDir: string): Promise<boolean> {
    if (lowered(parentOf(node.path)) === lowered(targetDir)) {
      flash('已经在这个目录下了', 'info')
      return false
    }
    if (mutating) return false
    mutating = true
    try {
      const result = await source.api.move(node.path, targetDir)
      if (!result.ok) {
        flash(failureText(result.code), 'error')
        return false
      }

      setTree(result.tree)
      const next = joinPath(targetDir, baseNameOf(node.path))
      relocateTabs(node.path, next, node.kind === 'folder')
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

  function targetDir(): string {
    const marked = selected()
    const currentTree = tree()
    if (!marked) return currentTree?.rootDir ?? ''
    if (lowered(marked) === lowered(currentTree?.rootDir ?? '')) return marked
    const folder = findNode(currentTree?.nodes ?? [], marked)
    return folder?.kind === 'folder' ? marked : parentOf(marked)
  }

  return {
    label: source.label,
    scope: source.scope,
    get root(): string {
      return tree()?.rootDir ?? ''
    },
    get rootName(): string {
      const rootDir = tree()?.rootDir
      return rootDir ? (rootDir.split(/[\\/]/).filter(Boolean).pop() ?? '') : ''
    },
    get nodes(): NoteNode[] {
      return sortedNodes(tree()?.nodes ?? [], sort())
    },
    get phase(): NotePhase {
      return phase()
    },
    get reason(): NoteErrorCode | null {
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
    get tabs(): NoteTab[] {
      return tabs()
    },
    get activePath(): string | null {
      return activePath()
    },
    get activeTab(): NoteTab | null {
      const path = activePath()
      return path ? (tabAt(path) ?? null) : null
    },
    get targetDir(): string {
      return targetDir()
    },
    get anyExpanded(): boolean {
      return Object.values(expanded()).some(Boolean)
    },
    isDirty(path: string): boolean {
      const tab = tabAt(path)
      return tab ? tab.content !== tab.saved : false
    },
    childrenOf(node: NoteNode): NoteNode[] {
      return sortedNodes(node.children ?? [], sort())
    },
    toggleExpand,
    toggleExpandAll,
    cycleSort,
    select(path: string | null): void {
      setSelected(path)
    },
    load,
    reload,
    refresh,
    expandDir,
    open,
    activate(path: string): void {
      focus(path)
    },
    close,
    setContent,
    save,
    create,
    rename,
    remove,
    move,
    reveal,
    moveTab,
    pasteImage,
    restoreTabs
  }
}

export const notes = createNotesStore({
  api: bridge.notes,
  root: () => appConfig.notesRoot,
  scope: 'notes',
  label: '知识仓库'
})

export const journal = createNotesStore({
  api: bridge.journal,
  root: () => appConfig.journalRoot,
  scope: 'journal',
  label: '流年碎记'
})
