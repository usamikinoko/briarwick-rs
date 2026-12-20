import { Dynamic } from 'solid-js/web'
import type { ImagingTool } from './tools'

export function ImagingPlaceholder(props: { tool: ImagingTool }) {
  return (
    <div class="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 text-center">
      <Dynamic component={props.tool.icon} class="size-8 text-muted-foreground/30" strokeWidth={1.4} />
      <p class="text-[12.5px] text-muted-foreground">{props.tool.label}·尚未开放</p>
    </div>
  )
}

export default ImagingPlaceholder
