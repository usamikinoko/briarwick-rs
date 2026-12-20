import { FolderOpen } from 'lucide-solid'
import { Tooltip } from '$lib/components/ui/tooltip'

export default function PickFolderButton(props: { onclick: () => void }) {
  return (
    <Tooltip label="选择目录" class="shrink-0">
      <button
        type="button"
        class="grid size-6 place-items-center rounded-[4px] text-muted-foreground/70 outline-none transition-colors hover:bg-foreground/[0.06] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
        aria-label="选择目录"
        onClick={props.onclick}
      >
        <FolderOpen class="size-[13px]" strokeWidth={1.9} />
      </button>
    </Tooltip>
  )
}
