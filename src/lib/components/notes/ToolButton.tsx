import type { JSX } from 'solid-js'
import { Tooltip } from '$lib/components/ui/tooltip'

export default function ToolButton(props: {
  label: string
  shortcut?: string
  active?: boolean
  disabled?: boolean
  onclick: () => void
  children: JSX.Element
}) {
  const hint = () => (props.shortcut ? `${props.label} · ${props.shortcut}` : props.label)

  return (
    <Tooltip label={hint()}>
      <button
        type="button"
        class="note-tool"
        data-active={props.active ?? false}
        aria-label={props.label}
        aria-pressed={props.active ?? false}
        disabled={props.disabled ?? false}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => props.onclick()}
      >
        {props.children}
      </button>
    </Tooltip>
  )
}
