import type { EditorView } from '@codemirror/view'
import { AlignLeft, X } from 'lucide-solid'
import { createEffect, createMemo, createSignal, For, onCleanup, Show } from 'solid-js'
import { Tooltip } from '$lib/components/ui/tooltip'
import { activeHeading, outlineOf, revealHeading } from './outline'

export default function NotesOutline(props: {
  view: EditorView | null
  tick: number
  onClose: () => void
}) {
  const [scrollTop, setScrollTop] = createSignal(0)
  const [list, setList] = createSignal<HTMLUListElement | null>(null)

  const headings = createMemo(() => {
    void props.tick
    return props.view ? outlineOf(props.view.state) : []
  })

  const current = createMemo(() => {
    scrollTop()
    return props.view ? activeHeading(props.view, headings()) : -1
  })

  createEffect(() => {
    const scroller = props.view?.scrollDOM
    if (!scroller) return

    let frame: number | null = null
    const onScroll = (): void => {
      if (frame !== null) return
      frame = requestAnimationFrame(() => {
        frame = null
        setScrollTop(scroller.scrollTop)
      })
    }

    onScroll()
    scroller.addEventListener('scroll', onScroll, { passive: true })
    onCleanup(() => {
      if (frame !== null) cancelAnimationFrame(frame)
      scroller.removeEventListener('scroll', onScroll)
    })
  })

  createEffect(() => {
    const element = list()
    const index = current()
    if (!element || index < 0) return

    const item = element.children[index]
    if (!(item instanceof HTMLElement)) return

    const rect = item.getBoundingClientRect()
    const box = element.getBoundingClientRect()
    if (rect.top < box.top) element.scrollTop -= box.top - rect.top
    else if (rect.bottom > box.bottom) element.scrollTop += rect.bottom - box.bottom
  })

  return (
    <nav class="note-outline" aria-label="悬浮目录">
      <div class="note-outline__head">
        <AlignLeft class="note-outline__mark" />
        <span class="note-outline__title">目录</span>
        <Tooltip label="关闭目录" class="ml-auto">
          <button
            type="button"
            class="note-outline__close"
            aria-label="关闭目录"
            onClick={() => props.onClose()}
          >
            <X />
          </button>
        </Tooltip>
      </div>

      <Show
        when={headings().length > 0}
        fallback={<p class="note-outline__empty">这篇笔记还没有标题</p>}
      >
        <ul class="note-outline__list" ref={(element) => setList(element)}>
          <For each={headings()}>
            {(heading, index) => (
              <li>
                <Tooltip label={heading.text} class="flex w-full">
                  <button
                    type="button"
                    class="note-outline__item"
                    data-level={heading.level}
                    data-active={index() === current()}
                    style={{ '--level': String(heading.level) }}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => props.view && revealHeading(props.view, heading.pos)}
                  >
                    <span class="note-outline__label">{heading.text}</span>
                  </button>
                </Tooltip>
              </li>
            )}
          </For>
        </ul>
      </Show>
    </nav>
  )
}
