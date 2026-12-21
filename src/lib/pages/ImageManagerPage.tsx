import {
  ClipboardPaste,
  Columns3,
  Copy,
  FolderPlus,
  Image as ImageIcon,
  ImageUp,
  Images,
  LayoutGrid,
  PanelLeftOpen,
  Pencil,
  Scaling,
  Trash
} from 'lucide-solid'
import { createEffect, createMemo, createSignal, For, Match, onCleanup, onMount, Show, Switch } from 'solid-js'
import type { LibraryFolder, LibraryImage } from '@ipc/contract'
import { Button } from '$lib/components/ui/button'
import FolderCard from '$lib/components/library/FolderCard'
import ImageCard from '$lib/components/library/ImageCard'
import ImageMasonry from '$lib/components/library/ImageMasonry'
import LibraryBreadcrumb from '$lib/components/library/LibraryBreadcrumb'
import LibraryTree from '$lib/components/library/LibraryTree'
import { CARD_GAP, columnsFor } from '$lib/components/library/columns'
import { askConfirm, askName } from '$lib/stores/dialog.svelte'
import { contextMenu, type ContextMenuEntry } from '$lib/stores/context-menu.svelte'
import { imageViewer } from '$lib/stores/image-viewer.svelte'
import {
  copyImage,
  createFolderIn,
  cycleCardSize,
  deleteFolder,
  deleteImage,
  library,
  openLibrary,
  pasteImage,
  renameFolder,
  renameImage,
  syncCounts,
  toggleLayout,
  toggleTree,
  uploadImages,
  navigate,
  toggleFolderCover
} from '$lib/stores/library.svelte'
import { route } from '$lib/stores/route.svelte'
import { cn } from '$lib/utils/cn'
import { observeWidth } from '$lib/utils/observe-width'

export default function ImageManagerPage() {
  onMount(() => void openLibrary())

  createEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null
    const onFocus = (): void => {
      if (route.active !== 'images' || document.hidden || timer) return
      timer = setTimeout(() => {
        timer = null
        if (route.active === 'images' && !document.hidden) void syncCounts()
      }, 350)
    }
    window.addEventListener('focus', onFocus)
    onCleanup(() => {
      window.removeEventListener('focus', onFocus)
      if (timer) clearTimeout(timer)
    })
  })

  let viewport: HTMLDivElement | undefined
  const [innerWidth, setInnerWidth] = createSignal(0)

  createEffect(() => {
    const element = viewport
    if (!element) return

    const style = getComputedStyle(element)
    const padding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight)
    onCleanup(observeWidth(element, (next) => setInnerWidth(Math.max(0, next - padding))))
  })

  const columns = createMemo(() => columnsFor(innerWidth(), library.columnTarget))

  let lastPath = ''
  createEffect(() => {
    const path = library.currentPath
    if (path === lastPath) return
    lastPath = path
    viewport?.scrollTo({ top: 0 })
  })

  const reasonText = createMemo(() =>
    library.reason === 'missing-root'
      ? '图像资源目录不存在或无法访问'
      : library.reason === 'outside-root'
        ? '该目录不在图像资源目录内'
        : '读取目录失败，请稍后重试'
  )

  async function newFolderIn(dir: string): Promise<void> {
    const name = await askName({ title: '新建目录', placeholder: '目录名称', confirmText: '创建' })
    if (!name) return
    await createFolderIn(dir, name)
  }

  async function renameFolderItem(folder: LibraryFolder): Promise<void> {
    const name = await askName({
      title: '重命名目录',
      initial: folder.name,
      confirmText: '保存'
    })
    if (!name || name === folder.name) return
    await renameFolder(folder.path, name)
  }

  async function removeFolderItem(folder: LibraryFolder): Promise<void> {
    const confirmed = await askConfirm({
      title: '删除目录',
      message: `「${folder.name}」及其中 ${folder.imageCount} 张图片会移到系统回收站。`,
      confirmText: '移到回收站',
      danger: true
    })
    if (confirmed) await deleteFolder(folder.path)
  }

  async function renameImageItem(image: LibraryImage): Promise<void> {
    const name = await askName({
      title: '重命名图片',
      initial: image.name,
      confirmText: '保存'
    })
    if (!name || name === image.name) return
    await renameImage(image.path, name)
  }

  async function removeImageItem(image: LibraryImage): Promise<void> {
    const confirmed = await askConfirm({
      title: '删除图片',
      message: `「${image.name}」会移到系统回收站。`,
      confirmText: '移到回收站',
      danger: true
    })
    if (confirmed) await deleteImage(image.path)
  }

  const folderMenu = (folder: LibraryFolder): ContextMenuEntry[] => [
    {
      label: '新建子目录',
      icon: FolderPlus,
      disabled: library.busy,
      onSelect: () => void newFolderIn(folder.path)
    },
    { label: '重命名', icon: Pencil, disabled: library.busy, onSelect: () => void renameFolderItem(folder) },
    {
      label: '删除目录',
      icon: Trash,
      disabled: library.busy,
      onSelect: () => void removeFolderItem(folder)
    }
  ]

  const imageMenu = (image: LibraryImage): ContextMenuEntry[] => {
    const coverSelected = () => library.covers.some((path) => path.toLowerCase() === image.path.toLowerCase())
    return [
      {
        label: '复制图片',
        icon: Copy,
        disabled: library.busy,
        onSelect: () => void copyImage(image.path)
      },
      {
        label: coverSelected() ? '取消目录封面' : '设为目录封面',
        icon: ImageIcon,
        disabled: library.busy,
        onSelect: () => void toggleFolderCover(library.currentPath, image.path)
      },
      {
        label: '重命名',
        icon: Pencil,
        disabled: library.busy,
        onSelect: () => void renameImageItem(image)
      },
      {
        label: '删除图片',
        icon: Trash,
        disabled: library.busy,
        onSelect: () => void removeImageItem(image)
      }
    ]
  }

  const blankMenu = (): ContextMenuEntry[] => [
    {
      label: '新建目录',
      icon: FolderPlus,
      disabled: library.busy,
      onSelect: () => void newFolderIn(library.currentPath)
    },
    {
      label: '上传图片',
      icon: ImageUp,
      disabled: !library.listing || library.busy,
      onSelect: () => void uploadImages()
    },
    {
      label: '粘贴图片',
      icon: ClipboardPaste,
      disabled: !library.listing || library.busy,
      onSelect: () => void pasteImage()
    }
  ]

  function onBlankMenu(event: MouseEvent): void {
    if ((event.target as HTMLElement).closest('[data-card]')) return
    contextMenu.show(event, blankMenu())
  }

  return (
    <section class="flex min-h-0 flex-1 flex-col bg-surface" aria-label="图像管理">
      <div class="flex min-h-0 flex-1">
        <div
          class={cn(
            'min-h-0 overflow-hidden transition-[width] duration-200 ease-out',
            library.treeOpen ? 'w-60' : 'w-0'
          )}
        >
          <LibraryTree />
        </div>

        <div class="flex min-h-0 min-w-0 flex-1 flex-col">
          <header class="flex h-10 shrink-0 items-center justify-between gap-4 border-b border-line px-4">
            <div class="flex min-w-0 items-center gap-1">
              <Show when={!library.treeOpen}>
                <Button
                  size="icon"
                  class="shrink-0 text-muted-foreground"
                  tooltip="展开文件树"
                  onClick={() => toggleTree()}
                >
                  <PanelLeftOpen class="size-4" strokeWidth={1.9} />
                </Button>
              </Show>
              <LibraryBreadcrumb />
            </div>

            <div class="flex shrink-0 items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                class="shrink-0"
                tooltip={library.cardSizeLabel}
                onClick={() => cycleCardSize()}
              >
                <Scaling class="size-4" strokeWidth={1.9} />
              </Button>
              <Button
                variant="outline"
                size="icon"
                class="shrink-0"
                tooltip={
                  library.layout === 'masonry'
                    ? library.canMasonry
                      ? '切换为网格展示'
                      : '当前目录含子目录，瀑布流不生效'
                    : '切换为瀑布流展示'
                }
                onClick={() => toggleLayout()}
              >
                <Show
                  when={library.layout === 'masonry'}
                  fallback={<LayoutGrid class="size-4" strokeWidth={1.9} />}
                >
                  <Columns3 class="size-4" strokeWidth={1.9} />
                </Show>
              </Button>
              <Button
                variant="outline"
                size="icon"
                class="shrink-0"
                disabled={!library.listing || library.busy}
                tooltip="上传图片"
                onClick={() => void uploadImages()}
              >
                <ImageUp class="size-4" strokeWidth={1.9} />
              </Button>
              <Button
                variant="outline"
                size="icon"
                class="shrink-0"
                disabled={!library.listing || library.busy}
                tooltip="粘贴图片"
                onClick={() => void pasteImage()}
              >
                <ClipboardPaste class="size-4" strokeWidth={1.9} />
              </Button>
            </div>
          </header>

          <div
            ref={viewport}
            class="min-h-0 flex-1 overflow-y-auto p-4"
            onContextMenu={(event) => onBlankMenu(event)}
            role="presentation"
          >
            <Switch>
              <Match when={library.phase === 'error'}>
                <div class="flex h-full flex-col items-center justify-center gap-3 text-center">
                  <Images class="size-8 text-muted-foreground/40" strokeWidth={1.4} />
                  <p class="text-[13px] text-muted-foreground">
                    {library.reason === 'no-root' ? '还没有设置图像资源目录' : reasonText()}
                  </p>
                  <Show when={library.reason === 'no-root'}>
                    <Button variant="outline" size="sm" onClick={() => route.go('settings')}>
                      前往设置
                    </Button>
                  </Show>
                </div>
              </Match>
              <Match when={!library.listing}>
                <div class="flex h-full items-center justify-center">
                  <p class="text-[13px] text-muted-foreground">正在读取目录…</p>
                </div>
              </Match>
              <Match when={library.masonry}>
                <ImageMasonry
                  images={library.images}
                  columns={columns()}
                  onMenu={(event, image) => contextMenu.show(event, imageMenu(image))}
                  onOpen={(item) => imageViewer.open(item)}
                />
              </Match>
              <Match when={library.listing && !library.masonry}>
                <div
                  class="grid"
                  style={{
                    gap: `${CARD_GAP}px`,
                    'grid-template-columns': `repeat(${columns()}, minmax(0, 1fr))`
                  }}
                >
                  <For each={library.folders}>
                    {(folder) => (
                      <FolderCard
                        folder={folder}
                        onOpen={(path) => void navigate(path)}
                        onMenu={(event) => contextMenu.show(event, folderMenu(folder))}
                      />
                    )}
                  </For>

                  <For each={library.images}>
                    {(image) => (
                      <ImageCard
                        image={image}
                        onMenu={(event) => contextMenu.show(event, imageMenu(image))}
                        onOpen={(item) => imageViewer.open(item)}
                      />
                    )}
                  </For>
                </div>

                <Show when={library.isEmpty}>
                  <div class="pointer-events-none flex h-full min-h-[200px] items-center justify-center">
                    <p class="text-[13px] text-muted-foreground">这个目录还是空的，右键可以新建目录</p>
                  </div>
                </Show>
              </Match>
            </Switch>
          </div>
        </div>
      </div>
    </section>
  )
}
