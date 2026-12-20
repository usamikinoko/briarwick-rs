import { syntaxTree } from '@codemirror/language'
import type { EditorState } from '@codemirror/state'
import type { EditorView } from '@codemirror/view'
import type { SyntaxNode } from '@lezer/common'
import { HIGHLIGHT_COLORS, type HighlightColor } from './highlight'

/**
 * 工具栏用的行内格式化命令。
 *
 * 与快捷键共用同一批函数，所以「点按钮」和「按 Ctrl+B」改出来的文本完全一致。
 * 语义都是切换：已经有这个语法就摘掉标记，没有再包上；判断依据是语法树里
 * 有没有包住选区的那个节点，而不是在文本里找符号——源码里选上 `**x**` 与
 * 渲染态把光标停在粗体上，都会落到同一个节点上，行为一致。
 */

/** 工具栏可切换的行内语法。 */
export type InlineKind = 'strong' | 'em' | 'strike' | 'code'

const INLINE: Record<InlineKind, { node: string; mark: string }> = {
  strong: { node: 'StrongEmphasis', mark: '**' },
  em: { node: 'Emphasis', mark: '*' },
  strike: { node: 'Strikethrough', mark: '~~' },
  code: { node: 'InlineCode', mark: '`' }
}

/** 包住当前选区的那一个语法节点；没有就说明这段文字还没上过这个语法。 */
function enclosing(state: EditorState, kind: InlineKind): SyntaxNode | null {
  const { from, to } = state.selection.main
  let node: SyntaxNode | null = syntaxTree(state).resolveInner(from, 1)
  while (node) {
    if (node.name === INLINE[kind].node && node.to >= to) return node
    node = node.parent
  }
  return null
}

/** 语法节点首尾的标记区间：强调的星号、删除线的波浪号、行内代码的反引号。 */
function markRanges(node: SyntaxNode): { from: number; to: number }[] {
  const ranges: { from: number; to: number }[] = []
  for (let child = node.firstChild; child; child = child.nextSibling) {
    if (/Mark$/.test(child.name)) ranges.push({ from: child.from, to: child.to })
  }
  return ranges
}

/** 删掉标记之后，原来的位置落在哪里；落进标记内部的（光标停在上）贴到标记起点。 */
function shift(pos: number, ranges: readonly { from: number; to: number }[]): number {
  let delta = 0
  for (const range of ranges) {
    if (range.to <= pos) delta += range.to - range.from
    else if (range.from < pos) delta += pos - range.from
  }
  return pos - delta
}

/** 选区是否已经带有这个语法，工具栏据此点亮按钮。 */
export function hasInline(state: EditorState, kind: InlineKind): boolean {
  return enclosing(state, kind) !== null
}

export function toggleInline(view: EditorView, kind: InlineKind): boolean {
  const state = view.state
  const { from, to } = state.selection.main
  const node = enclosing(state, kind)

  if (node) {
    const ranges = markRanges(node)
    if (ranges.length > 0) {
      view.dispatch({
        changes: ranges,
        selection: { anchor: shift(from, ranges), head: shift(to, ranges) }
      })
      return true
    }
  }

  const { mark } = INLINE[kind]
  const text = state.sliceDoc(from, to)
  view.dispatch({
    changes: { from, to, insert: `${mark}${text}${mark}` },
    selection: { anchor: from + mark.length, head: from + mark.length + text.length }
  })
  return true
}

/** 当前行是几级标题；0 表示正文。 */
export function headingLevelAt(state: EditorState): number {
  const line = state.doc.lineAt(state.selection.main.head)
  const match = /^(#{1,6})\s/.exec(line.text)
  return match ? match[1].length : 0
}

/** 「正文」：只摘掉行首的井号，不着其它行内语法。 */
export function clearHeading(view: EditorView): boolean {
  const line = view.state.doc.lineAt(view.state.selection.main.head)
  const match = /^#{1,6}\s+/.exec(line.text)
  if (!match) return false
  view.dispatch({ changes: { from: line.from, to: line.from + match[0].length } })
  return true
}

/** 一处 `==…==` 高亮：外圈标记、内文（去掉 emoji 前缀）与颜色。 */
export interface HighlightSpan {
  readonly from: number
  readonly to: number
  readonly innerFrom: number
  readonly innerTo: number
  readonly color: HighlightColor
}

const HIGHLIGHT = /==([^\n]+?)==/g

/** 读出一段高亮的颜色：`==🔴红==` 靠 emoji 认色，没有 emoji 就是姜黄。 */
function prefixOf(text: string): { color: HighlightColor; length: number } {
  for (const entry of HIGHLIGHT_COLORS) {
    if (entry.emoji && text.startsWith(entry.emoji)) {
      return { color: entry.name, length: entry.emoji.length }
    }
  }
  return { color: 'yellow', length: 0 }
}

/** 盖住选区的那个高亮；跨行返回 null，一段高亮不跨行。 */
export function highlightAt(state: EditorState, from: number, to: number): HighlightSpan | null {
  const line = state.doc.lineAt(from)
  if (state.doc.lineAt(to).number !== line.number) return null

  HIGHLIGHT.lastIndex = 0
  for (let match = HIGHLIGHT.exec(line.text); match; match = HIGHLIGHT.exec(line.text)) {
    const start = line.from + match.index
    const end = start + match[0].length
    if (start <= from && to <= end) {
      const { color, length } = prefixOf(match[1])
      return { from: start, to: end, innerFrom: start + 2 + length, innerTo: end - 2, color }
    }
  }
  return null
}

/** 选区落在高亮里时返回它的颜色，用来给按钮下面的色条上色。 */
export function highlightColorAt(state: EditorState): HighlightColor | null {
  const { from, to } = state.selection.main
  return highlightAt(state, from, to)?.color ?? null
}

/**
 * 跨行选区：逐行上色。
 *
 * 一段 `==…==` 不能跨换行（扫高亮用的是 `[^\n]+?`），整段包起来只会得到一串
 * 不生效的等号，所以按行拆开各包一处；已经上过色的那一段就地换色或跳过，
 * 反复点同一个颜色不会叠出 `====`。
 */
/** 行首的块级符号：标题的井号、引用与列表的标记。跨行上色时跳过它们。 */
const BLOCK_PREFIX = /^(#{1,6}\s+|>\s?|[-*+]\s+|\d+\.\s+)/

function paintRange(
  view: EditorView,
  from: number,
  to: number,
  entry: (typeof HIGHLIGHT_COLORS)[number] | undefined
): boolean {
  const state = view.state
  const changes: { from: number; to?: number; insert?: string }[] = []
  const last = state.doc.lineAt(to).number

  for (let number = state.doc.lineAt(from).number; number <= last; number += 1) {
    const line = state.doc.line(number)
    // 选区从行首开始时，把 `##`、`-`、`>` 留在高亮外面，否则会把标题写成普通段落
    const content = line.from + (BLOCK_PREFIX.exec(line.text)?.[0].length ?? 0)
    const start = Math.max(line.from, from, content)
    const end = Math.min(line.to, to)
    if (start >= end) continue

    const span = highlightAt(state, start, end)
    if (span) {
      const inner = state.sliceDoc(span.innerFrom, span.innerTo)
      if (!entry) {
        changes.push({ from: span.from, to: span.to, insert: inner })
      } else if (entry.name !== span.color) {
        changes.push({
          from: span.from,
          to: span.to,
          insert: `==${entry.emoji}${inner}==`
        })
      }
      continue
    }

    if (!entry) continue
    changes.push({ from: start, insert: `==${entry.emoji}` })
    if (end > start) changes.push({ from: end, insert: '==' })
  }

  if (changes.length === 0) return false
  view.dispatch({ changes })
  return true
}

/**
 * 上色 / 换色 / 取消。
 *
 * 与粗体那几个按钮同一套手感：同色再点一次是取消，换一种颜色是就地替换，
 * 而不是在外面再套一层 `==…==`。
 */
export function applyHighlight(view: EditorView, color: HighlightColor | null): boolean {
  const state = view.state
  const { from, to } = state.selection.main
  const entry = color ? HIGHLIGHT_COLORS.find((item) => item.name === color) : undefined

  if (state.doc.lineAt(from).number !== state.doc.lineAt(to).number) {
    return paintRange(view, from, to, entry)
  }

  const span = highlightAt(state, from, to)

  if (span) {
    const inner = state.sliceDoc(span.innerFrom, span.innerTo)
    if (!entry || entry.name === span.color) {
      const start = span.from
      view.dispatch({
        changes: { from: span.from, to: span.to, insert: inner },
        selection: { anchor: start, head: start + inner.length }
      })
      return true
    }

    const insert = `==${entry.emoji}${inner}==`
    const start = span.from + 2 + entry.emoji.length
    view.dispatch({
      changes: { from: span.from, to: span.to, insert },
      selection: { anchor: start, head: start + inner.length }
    })
    return true
  }

  if (!entry) return false

  const text = state.sliceDoc(from, to)
  const insert = `==${entry.emoji}${text}==`
  const start = from + 2 + entry.emoji.length
  view.dispatch({
    changes: { from, to, insert },
    selection: { anchor: start, head: start + text.length }
  })
  return true
}
