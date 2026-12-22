import {
  ArrowUpDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  CloudUpload,
  Folder,
  FolderOpen,
  FolderPlus,
  FolderSearch,
  Music2,
  Pencil,
  RefreshCw,
  Square,
  Trash
} from 'lucide-solid'
import { createEffect, createSignal, For, onCleanup, Show, type JSX } from 'solid-js'
import type { MusicNode } from '@ipc/contract'
import { Button } from '$lib/components/ui/button'
import { askConfirm, askName } from '$lib/stores/dialog.svelte'
import { contextMenu, type ContextMenuEntry } from '$lib/stores/context-menu.svelte'
import { music } from '$lib/stores/music.svelte'
import { cancelSync, startSync, sync } from '$lib/stores/sync.svelte'
import { cn } from '$lib/utils/cn'

export default function MusicTree() {
  let pressed: { node: MusicNode; x: number; y: number } | null = null
  const [dragging, setDragging] = createSignal<MusicNode | null>(null)
  const [dropping, setDropping] = createSignal<string | null>(null)
  const [cursor, setCursor] = createSignal<{ x: number; y: number } | null>(null)

  let settled = 0
  let expandTimer: ReturnType<typeof setTimeout> | null = null
  let hovering: string | null = null

  const DRAG_THRESHOLD = 4
  const EXPAND_DELAY = 500
  const CLICK_GUARD = 180

  const currentPath = () => music.current?.path.toLowerCase() ?? ''
  const selected = () => music.selected?.toLowerCase() ?? ''

  function strip(path: string): string {
    return path.replace(/[\\/]+$/, '').toLowerCase()
  }

  function parentOf(path: string): string {
    const index = Math.max(path.lastIndexOf('\\'), path.lastIndexOf('/'))
    return index > 0 ? path.slice(0, index) : path
  }

  function canDrop(target: string): boolean {
    const source = dragging()
    if (!source) return false
    const from = strip(source.path)
    const destination = strip(target)
    if (destination === from || destination === parentOf(from)) return false
    if (source.kind === 'file') return true
    return !destination.startsWith(`${from}\\`) && !destination.startsWith(`${from}/`)
  }

  function dropTargetAt(x: number, y: number): string | null {
    const element = document.elementFromPoint(x, y) as HTMLElement | null
    return element?.closest<HTMLElement>('[data-music-drop]')?.dataset.musicDrop || null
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
      if (!music.expanded[next]) music.toggleExpand(next)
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

  function pressRow(event: PointerEvent, node: MusicNode): void {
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
    void music.move(source, target)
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

  async function askNew(dir: string): Promise<void> {
    music.select(dir)
    const name = await askName({
      title: '新建目录',
      placeholder: '目录名称',
      confirmText: '创建'
    })
    if (!name) return
    await music.create(dir, name)
  }

  async function askRename(node: MusicNode): Promise<void> {
    const name = await askName({
      title: node.kind === 'file' ? '重命名音乐' : '重命名目录',
      initial: node.name,
      confirmText: '保存'
    })
    if (!name || name === node.name) return
    await music.rename(node, name)
  }

  async function askDelete(node: MusicNode): Promise<void> {
    const confirmed = await askConfirm({
      title: node.kind === 'file' ? '删除音乐' : '删除目录',
      message:
        node.kind === 'file'
          ? `「${node.name}」会移到系统回收站。`
          : `「${node.name}」及其中所有内容会移到系统回收站。`,
      confirmText: '移到回收站',
      danger: true
    })
    if (confirmed) await music.remove(node)
  }

  const folderMenu = (node: MusicNode): ContextMenuEntry[] => [
    { label: '新建子目录', icon: FolderPlus, onSelect: () => void askNew(node.path) },
    { label: '重命名', icon: Pencil, onSelect: () => void askRename(node) },
    {
      label: '在系统资源管理器中展示',
      icon: FolderSearch,
      onSelect: () => void music.reveal(node.path)
    },
    { label: '删除目录', icon: Trash, onSelect: () => void askDelete(node) }
  ]

  const fileMenu = (node: MusicNode): ContextMenuEntry[] => [
    { label: '重命名', icon: Pencil, onSelect: () => void askRename(node) },
    { label: '删除文件', icon: Trash, onSelect: () => void askDelete(node) }
  ]

  const rootMenu = (): ContextMenuEntry[] => [
    { label: '新建子目录', icon: FolderPlus, onSelect: () => void askNew(music.root) },
    {
      label: '在系统资源管理器中展示',
      icon: FolderSearch,
      onSelect: () => void music.reveal(music.root)
    }
  ]

  function pick(node: MusicNode): void {
    if (Date.now() - settled < CLICK_GUARD) return
    music.select(node.path)
    if (node.kind === 'file') {
      void music.playTrack(node.path)
      return
    }
    if ((node.children?.length ?? 0) > 0) music.toggleExpand(node.path)
  }

  function renderBranch(node: MusicNode, depth: number): JSX.Element {
    const isFolder = node.kind === 'folder'
    const open = (): boolean => music.expanded[node.path] ?? false
    const active = (): boolean => !isFolder && currentPath() === node.path.toLowerCase()
    const marked = (): boolean => selected() === node.path.toLowerCase()

    return (
      <>
        <div
          role="treeitem"
          aria-label={node.name}
          aria-selected={marked()}
          aria-expanded={isFolder && (node.children?.length ?? 0) > 0 ? open() : undefined}
          aria-level={depth + 2}
          tabindex="-1"
          data-music-drop={isFolder ? node.path : undefined}
          class={cn(
            'flex h-8 items-center gap-1.5 rounded-[4px] pr-2.5 text-[13px] leading-5 transition-colors',
            active() || marked()
              ? 'bg-accent font-medium text-foreground'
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
              onClick={() => music.toggleExpand(node.path)}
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
              fallback={<Music2 class="size-[18px] shrink-0" strokeWidth={1.9} />}
            >
              <Show
                when={open()}
                fallback={<Folder class="size-[18px] shrink-0" strokeWidth={1.9} />}
              >
                <FolderOpen class="size-[18px] shrink-0" strokeWidth={1.9} />
              </Show>
            </Show>
            <span class="truncate">{node.name}</span>
          </button>

          <Show when={isFolder && (node.tracks ?? 0) > 0}>
            <span class="shrink-0 pl-1 text-[13px] tabular-nums text-muted-foreground/60">
              {node.tracks}
            </span>
          </Show>
        </div>

        <Show when={isFolder && open()}>
          <For each={music.childrenOf(node)}>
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
      aria-label="音乐文件树"
    >
      <header class="flex h-11 shrink-0 items-center justify-center gap-1 border-b border-line px-2">
        <Button
          size="icon"
          class="text-muted-foreground"
          tooltip="新建目录"
          onClick={() => void askNew(music.targetDir || music.root)}
        >
          <FolderPlus class="size-[18px]" strokeWidth={1.9} />
        </Button>
        <Button
          size="icon"
          class="text-muted-foreground"
          tooltip="刷新列表"
          disabled={music.phase === 'loading'}
          onClick={() => void music.refresh()}
        >
          <RefreshCw
            class={cn('size-[18px]', music.phase === 'loading' && 'animate-spin')}
            strokeWidth={1.9}
          />
        </Button>
        <Button
          size="icon"
          class="text-muted-foreground"
          tooltip={music.sortLabel}
          onClick={() => music.cycleSort()}
        >
          <ArrowUpDown class="size-[18px]" strokeWidth={1.9} />
        </Button>
        <Button
          size="icon"
          class="text-muted-foreground"
          tooltip={music.anyExpanded ? '收起全部目录' : '展开全部目录'}
          onClick={() => music.toggleExpandAll()}
        >
          <Show
            when={music.anyExpanded}
            fallback={<ChevronsUpDown class="size-[18px]" strokeWidth={1.9} />}
          >
            <ChevronsDownUp class="size-[18px]" strokeWidth={1.9} />
          </Show>
        </Button>
        <Button
          size="icon"
          class={cn('text-muted-foreground', sync.running && 'text-primary')}
          tooltip={sync.running ? '中止同步' : '同步到 COS'}
          disabled={!music.root}
          onClick={() =>
            sync.running ? cancelSync('music') : void startSync('music')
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
        class="bw-no-scrollbar min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2.5 py-2.5"
        data-no-overlay-scroll="true"
        role="tree"
        aria-label="音乐文件树"
        tabindex="-1"
        data-music-drop={music.root}
      >
        <Show
          when={music.phase === 'error'}
          fallback={
            <Show
              when={music.phase === 'ready'}
              fallback={<p class="px-2 py-3 text-[13px] text-muted-foreground">正在读取目录…</p>}
            >
              <div
                role="treeitem"
                aria-label={music.rootName}
                aria-selected={false}
                aria-level={1}
                tabindex="-1"
                data-music-drop={music.root}
                class={cn(
                  'flex h-8 items-center gap-1.5 rounded-[4px] px-2.5 text-[13px] leading-5 text-foreground',
                  dropping() === music.root && 'bg-accent ring-1 ring-inset ring-ring/40'
                )}
                onContextMenu={(event) => contextMenu.show(event, rootMenu())}
              >
                <span class="grid size-6 shrink-0 place-items-center">
                  <FolderOpen class="size-[18px]" strokeWidth={1.9} />
                </span>
                <span class="min-w-0 flex-1 cursor-default truncate text-left">
                  {music.rootName}
                </span>
              </div>

              <Show when={music.nodes.length === 0}>
                <p class="px-2 py-2 text-[13px] leading-relaxed text-muted-foreground">
                  目录里还没有音乐文件
                </p>
              </Show>

              <For each={music.nodes}>{(node) => renderBranch(node, 0)}</For>
            </Show>
          }
        >
          <p class="px-2 py-3 text-[13px] leading-relaxed text-muted-foreground">
            {music.reason === 'no-root' ? '未设置音乐目录，请到设置页选择' : '目录不存在或无法访问'}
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
                  fallback={<Music2 class="size-[18px] shrink-0" strokeWidth={1.9} />}
                >
                  <Folder class="size-[18px] shrink-0" strokeWidth={1.9} />
                </Show>
                <span class="max-w-[150px] truncate">{item().name}</span>
              </div>
            )}
          </Show>
        )}
      </Show>
    </aside>
  )
}
