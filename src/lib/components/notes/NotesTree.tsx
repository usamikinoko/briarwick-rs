import {
  ArrowUpDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  CloudUpload,
  FilePlus,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  FolderSearch,
  Pencil,
  RefreshCw,
  Square,
  Trash
} from 'lucide-solid'
import { createEffect, createSignal, For, onCleanup, Show, type JSX } from 'solid-js'
import type { NoteNode } from '@ipc/contract'
import { Button } from '$lib/components/ui/button'
import { askConfirm, askName } from '$lib/stores/dialog.svelte'
import { contextMenu, type ContextMenuEntry } from '$lib/stores/context-menu.svelte'
import { displayName, type NotesStore } from '$lib/stores/notes.svelte'
import { notesPrefs } from '$lib/stores/notes-prefs.svelte'
import { cancelSync, startSync, sync } from '$lib/stores/sync.svelte'
import { cn } from '$lib/utils/cn'
import { formatWords } from './stats'

export default function NotesTree(props: { store: NotesStore }) {
  let pressed: { node: NoteNode; x: number; y: number } | null = null
  const [dragging, setDragging] = createSignal<NoteNode | null>(null)
  const [dropping, setDropping] = createSignal<string | null>(null)
  const [cursor, setCursor] = createSignal<{ x: number; y: number } | null>(null)

  let settled = 0
  let expandTimer: ReturnType<typeof setTimeout> | null = null
  let hovering: string | null = null

  const DRAG_THRESHOLD = 4
  const EXPAND_DELAY = 500
  const CLICK_GUARD = 180

  const activePath = () => props.store.activePath?.toLowerCase() ?? ''
  const selected = () => props.store.selected?.toLowerCase() ?? ''

  function canDrop(target: string): boolean {
    const source = dragging()
    if (!source) return false
    const from = strip(source.path)
    const destination = strip(target)
    if (destination === from || destination === parentOf(from)) return false
    if (source.kind === 'file') return true
    return !destination.startsWith(`${from}\\`) && !destination.startsWith(`${from}/`)
  }

  function strip(path: string): string {
    return path.replace(/[\\/]+$/, '').toLowerCase()
  }

  function parentOf(path: string): string {
    const index = Math.max(path.lastIndexOf('\\'), path.lastIndexOf('/'))
    return index > 0 ? path.slice(0, index) : path
  }

  function dropTargetAt(x: number, y: number): string | null {
    const element = document.elementFromPoint(x, y) as HTMLElement | null
    return element?.closest<HTMLElement>('[data-note-drop]')?.dataset.noteDrop || null
  }

  function aim(target: string | null): void {
    const next = target && canDrop(target) ? target : null
    setDropping(next)
    if (next === hovering) return

    hovering = next
    if (expandTimer) clearTimeout(expandTimer)
    expandTimer = null
    if (!next) return

    expandTimer = setTimeout(() => {
      expandTimer = null
      if (!props.store.expanded[next]) props.store.expandDir(next)
    }, EXPAND_DELAY)
  }

  function watch(): void {
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onRelease)
    window.addEventListener('pointercancel', stopDrag)
    window.addEventListener('keydown', onKey)
    window.addEventListener('blur', stopDrag)
  }

  function unwatch(): void {
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onRelease)
    window.removeEventListener('pointercancel', stopDrag)
    window.removeEventListener('keydown', onKey)
    window.removeEventListener('blur', stopDrag)
  }

  function pressRow(event: PointerEvent, node: NoteNode): void {
    if (event.button !== 0) return
    pressed = { node, x: event.clientX, y: event.clientY }
    watch()
  }

  function onMove(event: PointerEvent): void {
    if (!pressed) return

    if (!dragging()) {
      const far =
        Math.abs(event.clientX - pressed.x) > DRAG_THRESHOLD ||
        Math.abs(event.clientY - pressed.y) > DRAG_THRESHOLD
      if (!far) return
      setDragging(pressed.node)
    }

    setCursor({ x: event.clientX, y: event.clientY })
    aim(dropTargetAt(event.clientX, event.clientY))
  }

  function onRelease(): void {
    const source = dragging()
    const target = dropping()
    stopDrag()
    if (!source || !target) return
    settled = Date.now()
    void props.store.move(source, target)
  }

  function onKey(event: KeyboardEvent): void {
    if (event.key === 'Escape') stopDrag()
  }

  function stopDrag(): void {
    unwatch()
    pressed = null
    setDragging(null)
    setDropping(null)
    setCursor(null)
    hovering = null
    if (expandTimer) clearTimeout(expandTimer)
    expandTimer = null
  }

  onCleanup(() => {
    unwatch()
    if (expandTimer) clearTimeout(expandTimer)
  })

  createEffect(() => {
    if (!dragging()) return
    const style = document.body.style
    style.userSelect = 'none'
    style.cursor = 'grabbing'
    onCleanup(() => {
      style.userSelect = ''
      style.cursor = ''
    })
  })

  async function askNew(kind: 'folder' | 'file', dir: string): Promise<void> {
    props.store.select(dir)
    const name = await askName({
      title: kind === 'folder' ? '新建目录' : '新建笔记',
      placeholder: kind === 'folder' ? '目录名称' : '笔记名称',
      initial: kind === 'file' ? '未命名' : '',
      confirmText: '创建'
    })
    if (!name) return
    await props.store.create(name, kind, dir)
  }

  async function askRename(node: NoteNode): Promise<void> {
    const initial = node.kind === 'file' ? displayName(node.name) : node.name
    const name = await askName({
      title: node.kind === 'file' ? '重命名笔记' : '重命名目录',
      initial,
      confirmText: '保存'
    })
    if (!name || name === initial) return
    await props.store.rename(node, name)
  }

  async function askDelete(node: NoteNode): Promise<void> {
    const confirmed = await askConfirm({
      title: node.kind === 'file' ? '删除笔记' : '删除目录',
      message:
        node.kind === 'file'
          ? `「${displayName(node.name)}」会移到系统回收站。`
          : `「${node.name}」及其中所有内容会移到系统回收站。`,
      confirmText: '移到回收站',
      danger: true
    })
    if (confirmed) await props.store.remove(node)
  }

  const folderMenu = (node: NoteNode): ContextMenuEntry[] => [
    { label: '新建子目录', icon: FolderPlus, onSelect: () => void askNew('folder', node.path) },
    { label: '新建 MD 文件', icon: FilePlus, onSelect: () => void askNew('file', node.path) },
    { label: '重命名', icon: Pencil, onSelect: () => void askRename(node) },
    {
      label: '在系统资源管理器中展示',
      icon: FolderSearch,
      onSelect: () => void props.store.reveal(node.path)
    },
    { label: '删除目录', icon: Trash, onSelect: () => void askDelete(node) }
  ]

  const fileMenu = (node: NoteNode): ContextMenuEntry[] => [
    { label: '重命名', icon: Pencil, onSelect: () => void askRename(node) },
    { label: '删除文件', icon: Trash, onSelect: () => void askDelete(node) }
  ]

  const rootMenu = (): ContextMenuEntry[] => [
    {
      label: '新建子目录',
      icon: FolderPlus,
      onSelect: () => void askNew('folder', props.store.root)
    },
    {
      label: '新建 MD 文件',
      icon: FilePlus,
      onSelect: () => void askNew('file', props.store.root)
    },
    {
      label: '在系统资源管理器中展示',
      icon: FolderSearch,
      onSelect: () => void props.store.reveal(props.store.root)
    }
  ]

  function pick(node: NoteNode): void {
    if (Date.now() - settled < CLICK_GUARD) return
    props.store.select(node.path)
    if (node.kind === 'file') void props.store.open(node.path)
  }

  function renderBranch(node: NoteNode, depth: number): JSX.Element {
    const isFolder = node.kind === 'folder'
    const open = (): boolean => props.store.expanded[node.path] ?? false
    const active = (): boolean => activePath() === node.path.toLowerCase()
    const marked = (): boolean => selected() === node.path.toLowerCase()

    return (
      <>
        <div
          role="treeitem"
          aria-label={displayName(node.name)}
          aria-selected={marked()}
          aria-expanded={isFolder && (node.children?.length ?? 0) > 0 ? open() : undefined}
          aria-level={depth + 2}
          tabindex="-1"
          data-note-drop={isFolder ? node.path : undefined}
          class={cn(
            'flex h-8 items-center gap-1.5 rounded-[4px] pr-2.5 text-[13px] leading-5 transition-colors',
            active()
              ? 'bg-accent font-medium text-foreground'
              : marked()
                ? 'bg-accent/60 text-foreground'
                : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
            dropping() === node.path && 'bg-accent ring-1 ring-inset ring-ring/40',
            dragging()?.path === node.path && 'opacity-40'
          )}
          style={{ 'padding-left': `${6 + depth * 14}px` }}
          onPointerDown={(event) => pressRow(event, node)}
          onContextMenu={(event) =>
            contextMenu.show(event, isFolder ? folderMenu(node) : fileMenu(node))
          }
        >
          <Show
            when={isFolder && (node.children?.length ?? 0) > 0}
            fallback={<span class="size-6 shrink-0" aria-hidden="true"></span>}
          >
            <button
              class="grid size-6 shrink-0 place-items-center rounded-[4px] text-muted-foreground/70 transition-colors hover:bg-accent/60 hover:text-foreground"
              aria-label={open() ? `收起 ${node.name}` : `展开 ${node.name}`}
              aria-expanded={open()}
              onClick={() => props.store.toggleExpand(node.path)}
            >
              <ChevronRight
                class={cn('size-[18px] transition-transform', open() && 'rotate-90')}
                strokeWidth={2.2}
              />
            </button>
          </Show>

          <button
            class="flex min-w-0 flex-1 items-center gap-2 text-left"
            onClick={() => pick(node)}
            aria-current={active() ? 'page' : undefined}
          >
            <Show
              when={isFolder}
              fallback={
                <>
                  <FileText class="size-[18px] shrink-0" strokeWidth={1.8} />
                  <span class="truncate">{displayName(node.name)}</span>
                </>
              }
            >
              <Show
                when={open()}
                fallback={<Folder class="size-[18px] shrink-0" strokeWidth={1.9} />}
              >
                <FolderOpen class="size-[18px] shrink-0" strokeWidth={1.9} />
              </Show>
              <span class="truncate">{node.name}</span>
            </Show>
          </button>

          <Show when={notesPrefs.treeWords && node.words}>
            <span class="shrink-0 pl-1 text-[12px] leading-5 tabular-nums text-muted-foreground/45">
              {formatWords(node.words ?? 0)}
            </span>
          </Show>

          <Show when={!isFolder && props.store.isDirty(node.path)}>
            <span class="size-1.5 shrink-0 rounded-full bg-primary/70" aria-label="未保存"></span>
          </Show>
        </div>

        <Show when={isFolder && open()}>
          <For each={props.store.childrenOf(node)}>
            {(child) => renderBranch(child, depth + 1)}
          </For>
        </Show>
      </>
    )
  }

  return (
    <aside
      class={cn(
        'flex h-full w-[280px] shrink-0 flex-col border-r border-line bg-surface', 
        dragging() && 'select-none'
      )}
      aria-label={props.store.label}
    >
      <header class="flex h-11 shrink-0 items-center justify-center gap-1 border-b border-line px-2">
        <Button
          size="icon"
          class="text-muted-foreground"
          tooltip="新建目录"
          onClick={() => void askNew('folder', props.store.targetDir)}
        >
          <FolderPlus class="size-[18px]" strokeWidth={1.9} />
        </Button>
        <Button
          size="icon"
          class="text-muted-foreground"
          tooltip="刷新列表"
          disabled={props.store.phase === 'loading'}
          onClick={() => void props.store.refresh()}
        >
          <RefreshCw
            class={cn('size-[18px]', props.store.phase === 'loading' && 'animate-spin')}
            strokeWidth={1.9}
          />
        </Button>
        <Button
          size="icon"
          class="text-muted-foreground"
          tooltip={props.store.sortLabel}
          onClick={() => props.store.cycleSort()}
        >
          <ArrowUpDown class="size-[18px]" strokeWidth={1.9} />
        </Button>
        <Button
          size="icon"
          class="text-muted-foreground"
          tooltip={props.store.anyExpanded ? '收起全部目录' : '展开全部目录'}
          onClick={() => props.store.toggleExpandAll()}
        >
          <Show
            when={props.store.anyExpanded}
            fallback={<ChevronsUpDown class="size-[18px]" strokeWidth={1.9} />}
          >
            <ChevronsDownUp class="size-[18px]" strokeWidth={1.9} />
          </Show>
        </Button>
        <Button
          size="icon"
          class={cn('text-muted-foreground', sync.running && 'text-primary')}
          tooltip={sync.running ? '中止同步' : '同步到 COS'}
          disabled={!props.store.root}
          onClick={() =>
            sync.running ? cancelSync(props.store.scope) : void startSync(props.store.scope)
          }
        >
          <Show
            when={sync.running}
            fallback={<CloudUpload class="size-[18px]" strokeWidth={1.9} />}
          >
            <Square class="size-[18px]" strokeWidth={2} />
          </Show>
        </Button>
      </header>

      <div
        class="bw-no-scrollbar min-h-0 flex-1 space-y-0.5 overflow-y-auto p-2"
        data-no-overlay-scroll="true"
        role="tree"
        aria-label={`${props.store.label}文件树`}
        tabindex="-1"
        data-note-drop={props.store.root}
      >
        <Show
          when={props.store.phase === 'error'}
          fallback={
            <Show
              when={props.store.phase === 'ready'}
              fallback={
                <p class="px-2 py-3 text-[13px] text-muted-foreground">正在读取目录…</p>
              }
            >
              <div
                role="treeitem"
                aria-label={props.store.rootName}
                aria-selected={false}
                aria-level={1}
                tabindex="-1"
                data-note-drop={props.store.root}
                class={cn(
                  'flex h-8 items-center gap-1.5 rounded-[4px] px-2.5 text-[13px] leading-5 text-foreground',
                  dropping() === props.store.root && 'bg-accent ring-1 ring-inset ring-ring/40'
                )}
                onContextMenu={(event) => contextMenu.show(event, rootMenu())}
              >
                <span class="grid size-6 shrink-0 place-items-center">
                  <FolderOpen class="size-[18px]" strokeWidth={1.9} />
                </span>
                <span class="min-w-0 flex-1 cursor-default truncate text-left">
                  {props.store.rootName}
                </span>
              </div>

              <Show when={props.store.nodes.length === 0}>
                <p class="px-2 py-2 text-[13px] leading-relaxed text-muted-foreground">
                  目录里还没有文件，右键根目录即可新建
                </p>
              </Show>

              <For each={props.store.nodes}>{(node) => renderBranch(node, 0)}</For>
            </Show>
          }
        >
          <p class="px-2 py-3 text-[13px] leading-relaxed text-muted-foreground">
            {props.store.reason === 'no-root'
              ? `未设置${props.store.label}目录，请到设置页选择`
              : '目录不存在或无法访问'}
          </p>
        </Show>
      </div>

      <Show when={dragging()}>
        {(item) => (
          <Show when={cursor()}>
            {(pos) => (
              <div
                class="pointer-events-none fixed z-50 flex items-center gap-2 rounded-[4px] border border-line bg-surface px-2.5 py-1.5 text-[13px] leading-5 text-foreground shadow-floating"
                style={{ left: `${pos().x + 14}px`, top: `${pos().y + 10}px` }}
              >
                <Show
                  when={item().kind === 'folder'}
                  fallback={<FileText class="size-[18px] shrink-0" strokeWidth={1.8} />}
                >
                  <Folder class="size-[18px] shrink-0" strokeWidth={1.9} />
                </Show>
                <span class="max-w-[150px] truncate">{displayName(item().name)}</span>
              </div>
            )}
          </Show>
        )}
      </Show>
    </aside>
  )
}
