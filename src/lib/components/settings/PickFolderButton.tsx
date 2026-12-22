import { FolderOpen } from 'lucide-solid'
import { Tooltip } from '$lib/components/ui/tooltip'

export default function PickFolderButton(props: { onclick: () => void }) {
  return (
    <Tooltip label="选择目录" class="shrink-0">
      <button
        type="button"
        class="grid size-6 place-items-center rounded-[4px] text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/30"
        aria-label="选择目录"
        onClick={props.onclick}
      >
        <FolderOpen class="size-[18px]" strokeWidth={1.9} />
      </button>
    </Tooltip>
  )
}
