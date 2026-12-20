import type { EditorState } from '@codemirror/state'

/**
 * `==高亮==` 的实时渲染。
 *
 * Lezer 的 markdown 语法树不认识这段语法，所以在行文本上直接扫：
 * 两个等号收起，中间的文字挂上底色；`==🔴红==` 这种写法再用 emoji 换色。
 * 光标碰到某一处时把等号与 emoji 露出来，与其它行内标记的表现保持一致。
 */

export type HighlightSink = {
  hide(from: number, to: number): void
  style(from: number, to: number, cls: string): void
  marker(from: number, to: number, active: boolean): void
}

/**
 * 高亮色板：名字对应 markdown.scss 里的 `--md-hl-*` 底色，emoji 是写进正文的
 * 颜色前缀。工具栏的下拉直接复用这份表，两边不会出现「能选但渲染不出来」的颜色。
 */
export const HIGHLIGHT_COLORS = [
  { name: 'yellow', emoji: '', label: '姜黄' },
  { name: 'red', emoji: '🔴', label: '红色' },
  { name: 'orange', emoji: '🟠', label: '橙色' },
  { name: 'green', emoji: '🟢', label: '绿色' },
  { name: 'blue', emoji: '🔵', label: '蓝色' },
  { name: 'purple', emoji: '🟣', label: '紫色' }
] as const

export type HighlightColor = (typeof HIGHLIGHT_COLORS)[number]['name']

const MARKER = '=='
const PATTERN = /==([^\n]+?)==/g

type Span = { readonly from: number; readonly to: number }

/** 命中区间落在代码里就不算高亮：反引号内的等号是正文的一部分。 */
function blocked(spans: readonly Span[], from: number, to: number): boolean {
  return spans.some((span) => span.from < to && from < span.to)
}

export function paintHighlights(
  state: EditorState,
  from: number,
  to: number,
  hit: (from: number, to: number) => boolean,
  spans: readonly Span[],
  sink: HighlightSink
): void {
  const first = state.doc.lineAt(from).number
  const last = state.doc.lineAt(to).number

  for (let number = first; number <= last; number += 1) {
    const line = state.doc.line(number)
    if (!line.text.includes(MARKER)) continue

    PATTERN.lastIndex = 0

    for (let match = PATTERN.exec(line.text); match; match = PATTERN.exec(line.text)) {
      const start = line.from + match.index
      const end = start + match[0].length
      if (blocked(spans, start, end)) continue

      let color: HighlightColor = 'yellow'
      let prefix = 0
      for (const entry of HIGHLIGHT_COLORS) {
        if (entry.emoji && match[1].startsWith(entry.emoji)) {
          color = entry.name
          prefix = entry.emoji.length
          break
        }
      }

      // 碰到这一处高亮就把 `==` 露出来、文字退回纯文本，段里其它高亮不受影响
      const live = hit(start, end)
      sink.marker(start, start + MARKER.length, live)
      sink.marker(end - MARKER.length, end, live)
      if (prefix > 0) sink.marker(start + MARKER.length, start + MARKER.length + prefix, live)
      const innerFrom = start + MARKER.length + prefix
      const innerTo = end - MARKER.length
      sink.style(innerFrom, innerTo, live ? 'cm-md-plain' : `cm-md-hl cm-md-hl-${color}`)
    }
  }
}
