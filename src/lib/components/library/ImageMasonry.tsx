import { createEffect, createMemo, createSignal, For, onCleanup } from 'solid-js'
import type { LibraryImage } from '@ipc/contract'
import { observeWidth } from '$lib/utils/observe-width'
import { CARD_GAP } from './columns'
import ImageCard from './ImageCard'

export default function ImageMasonry(props: {
  images: readonly LibraryImage[]
  columns: number
  revealed: boolean
  delayOf: (path: string) => number
  onMenu: (event: MouseEvent, image: LibraryImage) => void
  onOpen: (image: LibraryImage) => void
}) {
  let host: HTMLDivElement | undefined
  const [width, setWidth] = createSignal(0)

  createEffect(() => {
    const element = host
    if (!element) return
    onCleanup(observeWidth(element, (next) => setWidth(next)))
  })

  const span = createMemo(() => Math.max(1, (width() - CARD_GAP * (props.columns - 1)) / props.columns))

  function heightOf(image: LibraryImage): number {
    const ratio = image.width && image.height ? image.width / image.height : 0
    return (ratio > 0 ? 1 / ratio : 0.75) * span() + CARD_GAP
  }

  const buckets = createMemo(() => {
    const lists: LibraryImage[][] = Array.from({ length: props.columns }, () => [])
    const heights = new Array<number>(props.columns).fill(0)

    for (const image of props.images) {
      let target = 0
      for (let index = 1; index < props.columns; index += 1) {
        if (heights[index] < heights[target]) target = index
      }
      lists[target].push(image)
      heights[target] += heightOf(image)
    }

    return lists
  })

  return (
    <div ref={host} class="flex items-start" style={{ gap: `${CARD_GAP}px` }}>
      <For each={buckets()}>
        {(bucket) => (
          <div class="flex min-w-0 flex-1 flex-col" style={{ gap: `${CARD_GAP}px` }}>
            <For each={bucket}>
              {(image) => (
                <ImageCard
                  masonry
                  image={image}
                  revealed={props.revealed}
                  delay={props.delayOf(image.path)}
                  onMenu={(event) => props.onMenu(event, image)}
                  onOpen={props.onOpen}
                />
              )}
            </For>
          </div>
        )}
      </For>
    </div>
  )
}
