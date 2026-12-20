import type { ChangeSpec } from '@codemirror/state'
import type { EditorView } from '@codemirror/view'

/**
 * 落改动，并把光标带着走。
 *
 * 只给 changes 时，光标停在插入点之前——空行上按 Ctrl+L 会落在 `- [ ] ` 前面，
 * 还得手动挪到后面才能打字。这里按插入点右侧重映射一次，新加的前缀因此落在
 * 光标身后，按下快捷键就能直接接着写。
 */
function commit(view: EditorView, changes: ChangeSpec): void {
  const mapped = view.state.changes(changes)
  const { from, to } = view.state.selection.main
  view.dispatch({
    changes: mapped,
    selection: { anchor: mapped.mapPos(from, 1), head: mapped.mapPos(to, 1) }
  })
}

/** 插入链接：先把标签文字选中，直接打字就替换掉默认的「链接」。 */
export function insertLink(view: EditorView): boolean {
  const { from, to } = view.state.selection.main
  const text = view.state.sliceDoc(from, to) || '链接'
  const insert = `[${text}](url)`

  view.dispatch({
    changes: { from, to, insert },
    selection: { anchor: from + 1, head: from + 1 + text.length }
  })
  return true
}

/**
 * 行首标题：同一级再按一次就取消，换级别只换前缀。
 *
 * 只改行首那一小段，正文一个字都不动——早先的写法在没有标题时把整行文本
 * 连同前缀一起插回行首，结果标题被复制了一份。
 */
export function heading(view: EditorView, level: number): boolean {
  const line = view.state.doc.lineAt(view.state.selection.main.head)
  const existing = /^(#{1,6})\s+/.exec(line.text)
  const prefix = `${'#'.repeat(level)} `

  commit(
    view,
    existing
      ? {
          from: line.from,
          to: line.from + existing[0].length,
          insert: existing[1].length === level ? '' : prefix
        }
      : { from: line.from, insert: prefix }
  )
  return true
}

/** 围栏代码块：整段包起来，空选区则把光标放进块内。 */
export function fence(view: EditorView): boolean {
  const { from, to } = view.state.selection.main
  const body = view.state.sliceDoc(from, to)
  const insert = `\`\`\`\n${body}\n\`\`\``
  view.dispatch({
    changes: { from, to, insert },
    selection: { anchor: from + 4 }
  })
  return true
}

/** 插入图像语法；所在行还有别的文字时单独起一段，免得图挤在句子中间。 */
export function insertImage(view: EditorView, path: string): boolean {
  const { from, to } = view.state.selection.main
  const line = view.state.doc.lineAt(from)
  const syntax = `![](${path})`
  const isolated = line.text.trim().length > 0
  const insert = isolated ? `\n\n${syntax}\n\n` : syntax

  view.dispatch({
    changes: { from, to, insert },
    selection: { anchor: from + insert.length }
  })
  return true
}

/** 缩进：光标处补两个空格；Shift+Tab 退掉光标前的一到两个空格。 */
export function indent(view: EditorView, outdent = false): boolean {
  const { from, head } = view.state.selection.main

  if (outdent) {
    const line = view.state.doc.lineAt(head)
    const before = view.state.sliceDoc(Math.max(line.from, head - 2), head)
    const strip = / *$/.exec(before)?.[0].length ?? 0
    if (strip === 0) return false
    view.dispatch({ changes: { from: head - strip, to: head } })
    return true
  }

  view.dispatch({ changes: { from, insert: '  ' } })
  return true
}

/**
 * 行首前缀：选区碰到的每一行，已有同一前缀就摘掉，没有就补上。
 *
 * 逐行处理而不是把整段包起来，多行选中时一次就能把一个段落变成列表或引用；
 * 删前缀时按匹配到的长度删，`>   ` 这种多打了空格的旧写法也能一次清干净。
 */
function togglePrefix(view: EditorView, prefix: string, pattern: RegExp): boolean {
  const { from, to } = view.state.selection.main
  const first = view.state.doc.lineAt(from).number
  const last = view.state.doc.lineAt(to).number
  const changes: ChangeSpec[] = []

  for (let number = first; number <= last; number += 1) {
    const line = view.state.doc.line(number)
    const hit = pattern.exec(line.text)
    changes.push(
      hit ? { from: line.from, to: line.from + hit[0].length } : { from: line.from, insert: prefix }
    )
  }

  commit(view, changes)
  return true
}

/** 引用：`> ` 开头，再按一次撤掉。 */
export function quote(view: EditorView): boolean {
  return togglePrefix(view, '> ', /^>\s?/)
}

/** 无序列表：`- ` 开头。 */
export function bulletList(view: EditorView): boolean {
  return togglePrefix(view, '- ', /^[-*+]\s+/)
}

/** 有序列表：每行补 `1. `，序号交给渲染层按行排。 */
export function orderedList(view: EditorView): boolean {
  return togglePrefix(view, '1. ', /^\d+[.)]\s+/)
}

/** 任务项：`- [ ] ` 开头；已有任务项（含已放弃）时整段前缀一起摘掉。 */
export function taskList(view: EditorView): boolean {
  return togglePrefix(view, '- [ ] ', /^[-*+]\s+\[[ xX-]\]\s+/)
}

const TABLE = '| 列 1 | 列 2 |\n| --- | --- |\n|  |  |'

/** 插入表格骨架；光标在空行上就直接落表，不在空行上则单独起一段。 */
export function insertTable(view: EditorView): boolean {
  const { from, to } = view.state.selection.main
  const isolated = view.state.doc.lineAt(from).text.trim().length > 0
  const insert = isolated ? `\n\n${TABLE}\n\n` : `${TABLE}\n`

  view.dispatch({
    changes: { from, to, insert },
    selection: { anchor: from + insert.length }
  })
  return true
}

/** 分割线：前后各留一行空行，免得被上一段当成 setext 标题。 */
export function insertRule(view: EditorView): boolean {
  const { from, to } = view.state.selection.main
  const insert = '\n\n---\n\n'

  view.dispatch({
    changes: { from, to, insert },
    selection: { anchor: from + insert.length }
  })
  return true
}
