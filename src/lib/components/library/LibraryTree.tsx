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
  PanelLeftClose,
  Pencil,
  Square,
  Trash
} from 'lucide-solid'
import { createSignal, For, Show } from 'solid-js'
import type { LibraryFolder } from '@ipc/contract'
import { bridge } from '$lib/bridge'
import { Button } from '$lib/components/ui/button'
import { askConfirm, askName } from '$lib/stores/dialog.svelte'
import { pushMessage } from '$lib/stores/message.svelte'
import { contextMenu, type ContextMenuEntry } from '$lib/stores/context-menu.svelte'
import { imageDrag } from '$lib/stores/image-drag.svelte'
import {
  createFolderIn,
  cycleSort,
  deleteFolder,
  library,
  moveFolder,
  moveImage,
  navigate,
  renameFolder,
  toggleExpand,
  toggleExpandAll,
  toggleTree
} from '$lib/stores/library.svelte'
import { cancelSync, startSync, sync } from '$lib/stores/sync.svelte'
import { cn } from '$lib/utils/cn'

const IMAGE_TYPE = 'application/x-briarwick-image'

export default function LibraryTree() {
  const expanded = () => library.expanded
  const current = () => library.currentPath.toLowerCase()
  const allOpen = () => library.anyExpanded

  const [dragging, setDragging] = createSignal<string | null>(null)
  const [dropping, setDropping] = createSignal<string | null>(null)

  const isActive = (path: string): boolean => current() === path.toLowerCase()

  const lowered = (path: string): string => path.replace(/[\\/]+$/, '').toLowerCase()

  const parentOf = (path: string): string =>
    lowered(path.slice(0, Math.max(path.lastIndexOf('\\'), path.lastIndexOf('/'))))

  function carriesImage(event: DragEvent): boolean {
    return event.dataTransfer?.types.includes(IMAGE_TYPE) ?? false
  }

  function canDrop(target: string): boolean {
    const source = dragging()
    if (!source || source === target) return false
    return (
      !lowered(target).startsWith(`${lowered(source)}\\`) &&
      !lowered(target).startsWith(`${lowered(source)}/`)
    )
  }

  function startDrag(event: DragEvent, path: string): void {
    setDragging(path)
    event.dataTransfer?.setData('text/plain', path)
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
  }

  function hover(event: DragEvent, target: string): void {
    if (carriesImage(event)) {
      const source = imageDrag.current
      if (source && parentOf(source) === lowered(target)) return
      event.preventDefault()
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
      setDropping(target)
      return
    }

    if (!canDrop(target)) return
    event.preventDefault()
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
    setDropping(target)
  }

  function leave(target: string): void {
    if (dropping() === target) setDropping(null)
  }

  async function drop(event: DragEvent, target: string): Promise<void> {
    event.preventDefault()
    const image = event.dataTransfer?.getData(IMAGE_TYPE) || imageDrag.current || ''
    const source = dragging() ?? event.dataTransfer?.getData('text/plain') ?? ''
    setDragging(null)
    setDropping(null)
    imageDrag.end()

    if (image) {
      if (parentOf(image) !== lowered(target)) await moveImage(image, target)
      return
    }

    if (!source || source === target) return

    if (await moveFolder(source, target)) {
      if (!expanded()[target]) await toggleExpand(target)
    }
  }

  function endDrag(): void {
    setDragging(null)
    setDropping(null)
  }

  async function createInside(dir: string): Promise<void> {
    const name = await askName({ title: '新建目录', placeholder: '目录名称', confirmText: '创建' })
    if (!name) return

    const created = await createFolderIn(dir, name)
    if (created && !expanded()[dir]) await toggleExpand(dir)
  }

  async function renameItem(folder: LibraryFolder): Promise<void> {
    const name = await askName({
      title: '重命名目录',
      initial: folder.name,
      confirmText: '保存'
    })
    if (!name || name === folder.name) return
    await renameFolder(folder.path, name)
  }

  async function removeItem(folder: LibraryFolder): Promise<void> {
    const confirmed = await askConfirm({
      title: '删除目录',
      message: `「${folder.name}」及其中 ${folder.imageCount} 张图片会移到系统回收站。`,
      confirmText: '移到回收站',
      danger: true
    })
    if (confirmed) await deleteFolder(folder.path)
  }

  async function revealFolder(path: string): Promise<void> {
    try {
      await bridge.library.showInFolder(path)
    } catch {
      pushMessage({ title: '无法打开资源管理器', tone: 'error' })
    }
  }

  const folderMenu = (folder: LibraryFolder): ContextMenuEntry[] => [
    { label: '新建子目录', icon: FolderPlus, onSelect: () => void createInside(folder.path) },
    { label: '重命名', icon: Pencil, onSelect: () => void renameItem(folder) },
    {
      label: '在系统资源管理器中展示',
      icon: FolderSearch,
      onSelect: () => void revealFolder(folder.path)
    },
    { label: '删除目录', icon: Trash, onSelect: () => void removeItem(folder) }
  ]

  const rootMenu = (): ContextMenuEntry[] => [
    { label: '新建目录', icon: FolderPlus, onSelect: () => void createInside(library.root) },
    {
      label: '在系统资源管理器中展示',
      icon: FolderSearch,
      onSelect: () => void revealFolder(library.root)
    }
  ]

  const renderBranch = (folder: LibraryFolder, depth: number) => {
    const open = () => expanded()[folder.path] ?? false
    const active = () => isActive(folder.path)

    return (
      <>
        <div
          role="treeitem"
          aria-label={folder.name}
          aria-selected={active()}
          aria-expanded={folder.folderCount > 0 ? open() : undefined}
          aria-level={depth + 2}
          tabindex="-1"
          class={cn(
            'flex h-[26px] items-center gap-0.5 rounded-[5px] pr-1.5 text-[12px] transition-colors',
            active()
              ? 'bg-primary/[0.09] font-medium text-primary'
              : 'text-muted-foreground hover:bg-foreground/[0.045] hover:text-foreground',
            dropping() === folder.path && 'bg-primary/10 ring-1 ring-inset ring-primary/40'
          )}
          style={{ 'padding-left': `${3 + depth * 11}px` }}
          draggable="true"
          onDragStart={(event) => startDrag(event, folder.path)}
          onDragEnd={() => endDrag()}
          onDragOver={(event) => hover(event, folder.path)}
          onDragLeave={() => leave(folder.path)}
          onDrop={(event) => void drop(event, folder.path)}
          onContextMenu={(event) => contextMenu.show(event, folderMenu(folder))}
        >
          <Show
            when={folder.folderCount > 0}
            fallback={<span class="size-[18px] shrink-0" aria-hidden="true" />}
          >
            <button
              class="grid size-[18px] shrink-0 place-items-center rounded-[4px] text-muted-foreground/70 transition-colors hover:bg-foreground/[0.07] hover:text-foreground"
              aria-label={open() ? `收起 ${folder.name}` : `展开 ${folder.name}`}
              aria-expanded={open()}
              onClick={() => void toggleExpand(folder.path)}
            >
              <ChevronRight
                class={cn('size-[11px] transition-transform', open() && 'rotate-90')}
                strokeWidth={2.2}
              />
            </button>
          </Show>

          <button
            class="flex min-w-0 flex-1 items-center gap-1.5 text-left"
            onClick={() => void navigate(folder.path)}
            aria-current={active() ? 'page' : undefined}
          >
            <Show when={open()} fallback={<Folder class="size-[13px] shrink-0" strokeWidth={1.9} />}>
              <FolderOpen class="size-[13px] shrink-0" strokeWidth={1.9} />
            </Show>
            <span class="truncate">{folder.name}</span>
          </button>

          <span
            class={cn(
              'min-w-[16px] shrink-0 rounded-[4px] px-1 text-center text-[10px] leading-[15px] tabular-nums',
              active()
                ? 'bg-primary/15 text-primary'
                : folder.imageCount > 0
                  ? 'bg-foreground/[0.06] text-muted-foreground'
                  : 'text-muted-foreground/40'
            )}
          >
            {folder.imageCount}
          </span>
        </div>

        <Show when={open()}>
          <For each={library.childrenOf(folder.path)}>
            {(child) => renderBranch(child, depth + 1)}
          </For>
        </Show>
      </>
    )
  }

  return (
    <aside class="flex h-full w-[232px] shrink-0 flex-col border-r border-line bg-surface" aria-label="文件树">
      <header class="flex h-11 shrink-0 items-center justify-center gap-1 border-b border-line px-2">
        <Button
          size="icon"
          class="text-muted-foreground"
          tooltip="新建目录"
          onClick={() => void createInside(library.currentPath || library.root)}
        >
          <FolderPlus class="size-[15px]" strokeWidth={1.9} />
        </Button>
        <Button size="icon" class="text-muted-foreground" tooltip={library.sortLabel} onClick={() => cycleSort()}>
          <ArrowUpDown class="size-[15px]" strokeWidth={1.9} />
        </Button>
        <Button
          size="icon"
          class="text-muted-foreground"
          tooltip={allOpen() ? '收起全部目录' : '展开全部目录'}
          onClick={() => void toggleExpandAll()}
        >
          <Show
            when={allOpen()}
            fallback={<ChevronsUpDown class="size-[15px]" strokeWidth={1.9} />}
          >
            <ChevronsDownUp class="size-[15px]" strokeWidth={1.9} />
          </Show>
        </Button>
        <Button
          size="icon"
          class={cn('text-muted-foreground', sync.running && 'text-primary')}
          tooltip={sync.running ? '中止同步' : '同步到 COS'}
          disabled={!library.root}
          onClick={() => (sync.running ? cancelSync() : void startSync())}
        >
          <Show when={sync.running} fallback={<CloudUpload class="size-[15px]" strokeWidth={1.9} />}>
            <Square class="size-[13px]" strokeWidth={2} />
          </Show>
        </Button>
        <Button size="icon" class="text-muted-foreground" tooltip="收起文件树" onClick={() => toggleTree()}>
          <PanelLeftClose class="size-[15px]" strokeWidth={1.9} />
        </Button>
      </header>

      <div class="min-h-0 flex-1 overflow-y-auto px-1.5 py-1.5" role="tree" aria-label="目录树" tabindex="-1">
        <Show
          when={library.root}
          fallback={<p class="px-2 py-3 text-[11.5px] text-muted-foreground">未设置图像资源目录</p>}
        >
          <div
            role="treeitem"
            aria-label={library.rootName}
            aria-selected={isActive(library.root)}
            aria-level={1}
            tabindex="-1"
            class={cn(
              'flex h-[28px] items-center gap-1 rounded-[5px] pl-1.5 pr-1.5 text-[12px] transition-colors',
              isActive(library.root)
                ? 'bg-primary/[0.09] font-medium text-primary'
                : 'text-foreground hover:bg-foreground/[0.045]',
              dropping() === library.root && 'bg-primary/10 ring-1 ring-inset ring-primary/40'
            )}
            onContextMenu={(event) => contextMenu.show(event, rootMenu())}
            onDragOver={(event) => hover(event, library.root)}
            onDragLeave={() => leave(library.root)}
            onDrop={(event) => void drop(event, library.root)}
          >
            <span class="grid size-[18px] shrink-0 place-items-center">
              <FolderOpen class="size-[14px]" strokeWidth={1.9} />
            </span>
            <button
              class="min-w-0 flex-1 truncate text-left"
              onClick={() => void navigate(library.root)}
              aria-current={isActive(library.root) ? 'page' : undefined}
            >
              {library.rootName}
            </button>
            <span
              class={cn(
                'min-w-[20px] shrink-0 rounded-[4px] px-1.5 text-center text-[10px] leading-[16px] tabular-nums',
                isActive(library.root)
                  ? 'bg-primary/15 text-primary'
                  : 'bg-foreground/[0.06] text-muted-foreground'
              )}
            >
              {library.rootImageCount}
            </span>
          </div>

          <For each={library.childrenOf(library.root)}>
            {(folder) => renderBranch(folder, 0)}
          </For>
        </Show>
      </div>
    </aside>
  )
}
