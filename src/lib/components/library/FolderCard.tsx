import { Folder } from 'lucide-solid'
import type { LibraryFolder } from '@ipc/contract'

export default function FolderCard(props: {
  folder: LibraryFolder
  onOpen: (path: string) => void
  onMenu: (event: MouseEvent) => void
}) {
  return (
    <button
      type="button"
      data-card="folder"
      class="group relative aspect-square overflow-hidden rounded-[4px] border border-line bg-muted/40 outline-none transition-colors hover:border-line-strong hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring/50"
      onClick={() => props.onOpen(props.folder.path)}
      onContextMenu={(event) => props.onMenu(event)}
    >
      <span class="flex h-full w-full flex-col items-center justify-center gap-3 px-2">
        <Folder
          class="size-12 text-muted-foreground/60 transition-colors group-hover:text-foreground/70"
          strokeWidth={1.2}
        />
        <span class="w-full truncate text-center text-[13px] font-medium leading-tight text-foreground/85">
          {props.folder.name}
        </span>
      </span>

      <span class="absolute right-2 top-2 rounded-[4px] bg-surface/90 px-2 text-[12px] tabular-nums leading-4 text-muted-foreground ring-1 ring-line">
        {props.folder.imageCount}
      </span>
    </button>
  )
}
