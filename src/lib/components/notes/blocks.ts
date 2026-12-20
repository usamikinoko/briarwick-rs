import { syntaxTree } from '@codemirror/language'
import { StateField, type EditorState, type Range } from '@codemirror/state'
import { Decoration, EditorView, type DecorationSet } from '@codemirror/view'
import type { NoteScope } from '@ipc/contract'
import { ImageLayoutWidget, layoutImages, layoutOf } from './image-layout'
import { TableWidget } from './table-block'
import { imageLayoutOn, sourceMode } from './toggles'

/**
 * 需要整块换掉的语法：表格与图像布局。
 *
 * 这两处要替换的区间跨了换行，只能是块装饰，而块装饰不允许由 ViewPlugin
 * 给出，所以单独放在状态字段里算。光标落到块上就整块退回源码，由装饰层接手。
 */

/** 选区是否碰到这一段；两端都算，光标停在块首尾也认。 */
function activeAt(state: EditorState, from: number, to: number): boolean {
  for (const range of state.selection.ranges) {
    if (range.from <= to && from <= range.to) return true
  }
  return false
}

/** 围栏块正文的原始文本：首尾两根围栏之间的那几行。 */
function fenceBody(state: EditorState, from: number, to: number): string {
  const lines: string[] = []
  for (let number = state.doc.lineAt(from).number + 1; number < state.doc.lineAt(to).number; number += 1) {
    lines.push(state.doc.line(number).text)
  }
  return lines.join('\n')
}

function compute(state: EditorState, scope: NoteScope): DecorationSet {
  if (state.field(sourceMode)) return Decoration.none

  const out: Range<Decoration>[] = []
  const layouts = state.field(imageLayoutOn)

  syntaxTree(state).iterate({
    enter: ({ node, name }) => {
      if (name === 'Table') {
        if (activeAt(state, node.from, node.to)) return false
        out.push(
          Decoration.replace({
            widget: new TableWidget(state.sliceDoc(node.from, node.to), node.from),
            block: true
          }).range(node.from, node.to)
        )
        return false
      }

      if (name !== 'FencedCode' || !layouts) return
      const info = node.getChild('CodeInfo')
      const layout = info ? layoutOf(state.sliceDoc(info.from, info.to).trim()) : null
      if (!layout) return

      // 光标停在起始围栏那一行就是要在改它：整块让位给源码
      const open = state.doc.lineAt(node.from)
      if (activeAt(state, open.from, open.to)) return false

      out.push(
        Decoration.replace({
          widget: new ImageLayoutWidget(layout, layoutImages(fenceBody(state, node.from, node.to)), scope, node.from),
          block: true
        }).range(node.from, node.to)
      )
      return false
    }
  })

  return Decoration.set(out, true)
}

export function noteBlocks(scope: NoteScope): StateField<DecorationSet> {
  return StateField.define<DecorationSet>({
    create: (state) => compute(state, scope),
    update(value, tr) {
      const toggled =
        tr.state.field(sourceMode) !== tr.startState.field(sourceMode) ||
        tr.state.field(imageLayoutOn) !== tr.startState.field(imageLayoutOn)
      if (!tr.docChanged && !tr.selection && !toggled) return value
      return compute(tr.state, scope)
    },
    provide: (field) => EditorView.decorations.from(field)
  })
}
