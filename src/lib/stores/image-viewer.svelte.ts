import { createSignal } from 'solid-js'
import type { LibraryImage } from '@ipc/contract'

const [state, setState] = createSignal<LibraryImage | null>(null)

export const imageViewer = {
  get image(): LibraryImage | null {
    return state()
  },
  open(image: LibraryImage): void {
    setState(image)
  },
  close(): void {
    setState(null)
  }
}
