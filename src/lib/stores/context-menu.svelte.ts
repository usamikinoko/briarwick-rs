import { createSignal, type Component } from 'solid-js'

export interface ContextMenuItem {
  readonly label: string
  readonly icon?: Component<any>
  readonly disabled?: boolean
  readonly onSelect: () => void
}

export type ContextMenuEntry = ContextMenuItem

interface MenuState {
  readonly open: boolean
  readonly x: number
  readonly y: number
  readonly items: readonly ContextMenuItem[]
}

const CLOSED: MenuState = { open: false, x: 0, y: 0, items: [] }
const [state, setState] = createSignal<MenuState>(CLOSED)

export const contextMenu = {
  get open(): boolean {
    return state().open
  },
  get x(): number {
    return state().x
  },
  get y(): number {
    return state().y
  },
  get items(): readonly ContextMenuItem[] {
    return state().items
  },
  show(event: MouseEvent, items: readonly ContextMenuItem[]): void {
    if (items.length === 0) return
    event.preventDefault()
    event.stopPropagation()
    setState({ open: true, x: event.clientX, y: event.clientY, items })
  },
  hide(): void {
    setState(CLOSED)
  }
}
