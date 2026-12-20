import { createSignal } from 'solid-js'

const [current, setCurrent] = createSignal<string | null>(null)

export const imageDrag = {
  get current(): string | null {
    return current()
  },
  start(path: string): void {
    setCurrent(path)
  },
  end(): void {
    setCurrent(null)
  }
}
