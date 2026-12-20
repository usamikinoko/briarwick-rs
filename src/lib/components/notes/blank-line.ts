import type { SyntaxNode } from '@lezer/common'
import { syntaxTree } from '@codemirror/language'
import { RangeSetBuilder, type EditorState, type Extension } from '@codemirror/state'
import {
  Decoration,
  ViewPlugin,
  type DecorationSet,
  type EditorView,
  type ViewUpdate
} from '@codemirror/view'

/**
 * 空行标记。
 *
 * 只给「一个字都没有」的行挂一个类（纯空白也算空行），高度交给 editor.scss：
 * 设置里开了「空行额外行高」才抬到正文的 1.5 倍，默认与正文同高。只改样式
 * 不改文本，光标进出、撤销、复制粘贴都不受影响。
 *
 * 判据只看文本内容，所以选区移动不需要重算；只扫可见范围，长文也不卡。
 *
 * 代码块里的空行不算——那里一行只有 22px，多出来的缝反而像内容断了，
 * 所以按语法树把围栏内外的空行分开。
 */

const blankLine = Decoration.line({ class: 'cm-blank-line' })

/** 这一行是不是落在代码块里（围栏与缩进代码都算）。 */
function inCode(state: EditorState, pos: number): boolean {
  let node: SyntaxNode | null = syntaxTree(state).resolveInner(pos, 1)
  for (; node; node = node.parent) {
    if (node.name === 'FencedCode' || node.name === 'CodeText' || node.name === 'CodeBlock') {
      return true
    }
  }
  return false
}

function scan(view: EditorView): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>()
  let last = -1

  for (const { from, to } of view.visibleRanges) {
    for (let pos = from; pos <= to; ) {
      const line = view.state.doc.lineAt(pos)
      // 可见范围可能从一行中间切过去，同一行会被扫两次
      if (line.from > last && line.text.trim() === '' && !inCode(view.state, line.from)) {
        builder.add(line.from, line.from, blankLine)
        last = line.from
      }
      pos = line.to + 1
    }
  }

  return builder.finish()
}

export const blankLines: Extension = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet

    constructor(view: EditorView) {
      this.decorations = scan(view)
    }

    update(update: ViewUpdate) {
      if (update.docChanged || update.viewportChanged) {
        this.decorations = scan(update.view)
      }
    }
  },
  { decorations: (plugin) => plugin.decorations }
)
