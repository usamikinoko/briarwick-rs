import type { LogEntry } from '@ipc/contract'
import { createEffect, createMemo, createSignal, For, onCleanup, Show } from 'solid-js'
import { pushMessage } from '$lib/stores/message.svelte'
import LogRow from './LogRow'
import { linesText } from './log-text'

const PAGE = 400

export default function LogStream(props: { entries: readonly LogEntry[] }) {
  const [viewport, setViewport] = createSignal<HTMLDivElement | null>(null)
  const [pinned, setPinned] = createSignal(true)
  const [anchor, setAnchor] = createSignal<number | null>(null)
  const [marked, setMarked] = createSignal<readonly number[]>([])
  let markTimer: ReturnType<typeof setTimeout> | null = null
  const [drawn, setDrawn] = createSignal(PAGE)

  const shown = createMemo(() => props.entries.slice(Math.max(0, props.entries.length - drawn())))
  const hidden = createMemo(() => Math.max(0, props.entries.length - drawn()))

  createEffect(() => {
    const count = shown().length
    const element = viewport()
    if (!element || !pinned() || count === 0) return
    element.scrollTop = element.scrollHeight
  })

  onCleanup(() => {
    if (markTimer) clearTimeout(markTimer)
  })

  function handleScroll(): void {
    const element = viewport()
    if (!element) return
    const distance = element.scrollHeight - element.scrollTop - element.clientHeight
    setPinned(distance < 24)
    if (element.scrollTop < 12) expand()
  }

  function expand(): void {
    const element = viewport()
    if (!element || hidden() === 0) return

    const fromBottom = element.scrollHeight - element.scrollTop
    setDrawn((value) => value + PAGE)
    requestAnimationFrame(() => {
      const current = viewport()
      if (current) current.scrollTop = current.scrollHeight - fromBottom
    })
  }

  function light(seqs: readonly number[]): void {
    setMarked(seqs)
    if (markTimer) clearTimeout(markTimer)
    markTimer = setTimeout(() => setMarked([]), 700)
  }

  async function copy(picked: readonly LogEntry[]): Promise<void> {
    if (picked.length === 0) return

    const first = picked[0]?.seq ?? 0
    const last = picked[picked.length - 1]?.seq ?? first

    try {
      await navigator.clipboard.writeText(linesText(picked))
      light(picked.map((entry) => entry.seq))
      pushMessage({
        title: first === last ? `已复制第 ${first} 行日志` : `已复制第 ${first}–${last} 行日志`,
        description: first === last ? undefined : `共 ${picked.length} 行`,
        tone: 'success',
        duration: 2400
      })
    } catch {
      pushMessage({ title: '复制失败', description: '剪贴板暂时不可用，请稍后重试', tone: 'error' })
    }
  }

  function pick(entry: LogEntry, event: MouseEvent): void {
    const from = anchor() === null ? -1 : props.entries.findIndex((item) => item.seq === anchor())
    const to = props.entries.findIndex((item) => item.seq === entry.seq)

    if (event.shiftKey && from >= 0 && to >= 0) {
      window.getSelection()?.removeAllRanges()
      void copy(props.entries.slice(Math.min(from, to), Math.max(from, to) + 1))
      return
    }

    const selection = window.getSelection()
    if (selection && !selection.isCollapsed) return

    setAnchor(entry.seq)
    void copy([entry])
  }

  return (
    <div
      ref={(element) => setViewport(element)}
      onScroll={handleScroll}
      class="min-h-0 flex-1 overflow-auto bg-surface py-2.5 font-mono"
      role="log"
      aria-live="polite"
      aria-label="运行日志"
    >
      <Show when={hidden() > 0}>
        <button
          class="mb-1 block w-full px-4 py-1.5 text-left text-[11px] text-muted-foreground transition-colors hover:text-foreground"
          onClick={expand}
        >
          更早还有 {hidden()} 行，滚到顶部或点此展开
        </button>
      </Show>

      <For each={shown()}>
        {(entry) => (
          <LogRow
            entry={entry}
            marked={marked().includes(entry.seq)}
            onPick={(event) => pick(entry, event)}
          />
        )}
      </For>

      <Show when={props.entries.length === 0}>
        <p class="px-4 py-6 text-[11.5px] text-muted-foreground">
          当前筛选条件下没有日志，换个等级或等系统产生新的记录。
        </p>
      </Show>
    </div>
  )
}
