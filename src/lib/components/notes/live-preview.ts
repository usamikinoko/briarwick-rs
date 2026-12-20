import type { EditorState, Extension, Range } from '@codemirror/state'
import { syntaxTree } from '@codemirror/language'
import {
  Decoration,
  EditorView,
  ViewPlugin,
  WidgetType,
  type DecorationSet,
  type ViewUpdate
} from '@codemirror/view'
import type { SyntaxNode, SyntaxNodeRef } from '@lezer/common'
import type { NoteScope } from '@ipc/contract'
import { noteBlocks } from './blocks'
import { CodeHeadWidget, codeWrap } from './code-block'
import { highlightCode } from './code-highlight'
import { paintHighlights } from './highlight'
import { ImageWidget, imageSource, parseImage } from './image-block'
import { layoutOf } from './image-layout'
import { webLinkLength } from './link-range'
import { taskStateOf, type TaskState } from './task-marker'
import { imageLayoutOn, sourceMode } from './toggles'

export { imageLayoutOn, setImageLayout, sourceMode, toggleSourceMode } from './toggles'

/**
 * 实时渲染的装饰层。
 *
 * 整个文档是一份可编辑文本，渲染只发生在「看不见的标记」上：语法符号
 * 用替换装饰收起来，内容用样式装饰加粗、变色，于是光标进出时只是同一段
 * 文字换了一套外观，选区、撤销、复制粘贴都由编辑器本身负责。
 *
 * 收起与展开的粒度：行内语法按「一个语法单元」论——光标碰到哪个标记，就只有
 * 那一处退回原文，同一段里其余语法照旧渲染；块级标记（`#`、`>`、列表符号、
 * 围栏）按「行」论，因为它们是替换装饰、光标本来就跳不进去，只有整行的判据
 * 才让「把光标移进这一行就能看到原始写法」成立。退回原文的内容挂 cm-md-plain，
 * 不带任何语法特有的粗细、斜体、删除线与颜色；标题与引用连整行的字号、字重、
 * 竖线、缩进也一并撤掉，让这一行看起来就是一行原文。
 *
 * Ctrl+/ 可以整篇切到源码：那时这一层直接不产出任何装饰。
 */

/** 行内语法：父节点名 → 内容样式。 */
const INLINE: Record<string, string> = {
  StrongEmphasis: 'cm-md-strong',
  Emphasis: 'cm-md-em',
  Strikethrough: 'cm-md-strike',
  InlineCode: 'cm-md-code'
}

const HIDDEN = Decoration.replace({})

/** 无序列表的圆点：把 `-` 换成它，宽度接近，不会让行首跳动。 */
class BulletWidget extends WidgetType {
  toDOM(): HTMLElement {
    const dot = document.createElement('span')
    dot.className = 'cm-md-bullet'
    dot.textContent = '•'
    return dot
  }
}

/** 分割线：整行换成一条居中的细线，光标进入该行时还原成 `---`。 */
class RuleWidget extends WidgetType {
  toDOM(): HTMLElement {
    const rule = document.createElement('div')
    rule.className = 'cm-md-rule'
    return rule
  }
}

/**
 * 任务框：点一下就换状态。
 *
 * 待办与已完成用原生复选框，勾选色跟着主题色走；已放弃另画一个小方块——
 * 原生复选框没法表达「划掉」这个状态，样式也和前两者必须分得开。
 * 点一下：待办 ↔ 已完成；已放弃则退回待办，免得点不回去。
 */
class TaskWidget extends WidgetType {
  constructor(
    private readonly state: TaskState,
    private readonly from: number,
    private readonly to: number
  ) {
    super()
  }

  override eq(other: TaskWidget): boolean {
    return other.state === this.state && other.from === this.from
  }

  toDOM(view: EditorView): HTMLElement {
    const box = document.createElement('input')
    box.type = 'checkbox'
    box.className = this.state === 'abandoned' ? 'cm-md-task cm-md-task-void' : 'cm-md-task'
    box.checked = this.state === 'done'
    // 三种状态共用原生复选框：已放弃用 indeterminate 记混合态（读屏会念 mixed），
    // 视觉上只是一个空的虚线框，点击与状态回报都走浏览器那一套
    box.indeterminate = this.state === 'abandoned'
    // 不抢焦点：勾选后光标仍然留在正文里
    box.onmousedown = (event) => event.preventDefault()
    box.onchange = () =>
      view.dispatch({
        changes: { from: this.from, to: this.to, insert: this.state === 'todo' ? '[x]' : '[ ]' }
      })
    return box
  }

  override ignoreEvent(): boolean {
    return true
  }
}

/**
 * 选区是否碰到某段文本。
 *
 * 光标是零宽区间，这里按半开区间 [from, to) 判定：停在标记的第一个字符上算
 * 碰到，停在整段末尾（正要往后写）不算——否则刚敲完一个语法它就又弹回原文。
 */
export function selectionHits(state: EditorState, from: number, to: number): boolean {
  for (const range of state.selection.ranges) {
    const head = range.from
    const tail = range.empty ? range.from + 1 : range.to
    if (head < to && from < tail) return true
  }
  return false
}

/** 选区是否与某段区间相交；两端都算碰到，光标正好停在块末也不漏判。 */
function rangeActive(state: EditorState, from: number, to: number): boolean {
  for (const range of state.selection.ranges) {
    if (range.from <= to && from <= range.to) return true
  }
  return false
}

/**
 * 选区是否落在某一行上。
 *
 * 块级标记用这个判据：`#`、`>`、列表符号、代码围栏都是替换装饰，光标进不到
 * 里面去，用「碰到这一处标记」判的话它们永远散不开、原文也就永远看不到。
 * 放宽到整行之后，光标移进这一行就能看到原始写法，行内的语法仍然逐处展开。
 */
export function lineActive(state: EditorState, pos: number): boolean {
  const line = state.doc.lineAt(pos)
  return rangeActive(state, line.from, line.to)
}

/** 取出语法节点的内容区间：去掉首尾各一个标记，剩下的才是要加样式的文字。 */
function innerOf(node: SyntaxNode): { from: number; to: number } {
  const first = node.firstChild
  const last = node.lastChild
  if (!first || !last || first === last) return { from: node.from, to: node.to }
  return { from: first.to, to: last.from }
}

/** 行内语法用来包裹内容的符号：链接括号、强调星号、行内代码反引号、删除线波浪线。 */
const MARK_NAMES = new Set(['LinkMark', 'EmphasisMark', 'CodeMark', 'StrikethroughMark'])

function marksOf(node: SyntaxNode): SyntaxNode[] {
  const marks: SyntaxNode[] = []
  for (let child = node.firstChild; child; child = child.nextSibling) {
    if (MARK_NAMES.has(child.name)) marks.push(child)
  }
  return marks
}

/** 只有 http(s) 才算链接：`www.` 开头的裸文本没有协议，点开也没法交给浏览器。 */
export function isWebLink(text: string): boolean {
  return /^https?:\/\//i.test(text)
}

/** 标记后面紧跟的那个空格一并收起，正文才贴到行首，不会整体缩进一格。 */
function skipSpace(state: EditorState, pos: number): number {
  return state.sliceDoc(pos, pos + 1) === ' ' ? pos + 1 : pos
}

/** 行内语法：只有它们参与「谁在最内层谁退回原文」的竞争。 */
const INLINE_NAMES = new Set([...Object.keys(INLINE), 'Link', 'Autolink'])

/**
 * 光标碰到的行内语法里，最内层的那个才退回原文。
 *
 * 否则点一下粗体里的斜体，外层的 `**` 也跟着散开、整段粗体一起变成纯文本，
 * 又回到了「一处改动牵动一片」的老样子。
 */
function innermost(node: SyntaxNode, hit: (from: number, to: number) => boolean): SyntaxNode {
  for (let child = node.firstChild; child; child = child.nextSibling) {
    if (!INLINE_NAMES.has(child.name)) continue
    if (hit(child.from, child.to)) return innermost(child, hit)
  }
  return node
}

/** 引用的嵌套层数：每层多缩进一档，`> >` 才不会挤在同一个位置。 */
function quoteDepth(node: SyntaxNode): number {
  let depth = 0
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (parent.name === 'Blockquote') depth += 1
  }
  return depth
}

/** 引用按整块论：从 `>` 往上找最外层的 Blockquote。 */
function quoteRoot(node: SyntaxNode): SyntaxNode {
  let root = node
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (parent.name === 'Blockquote') root = parent
  }
  return root
}

/** 这个列表项是不是任务项：任务项的 ListItem 下会多出一个 Task 子节点。 */
function isTaskItem(mark: SyntaxNode): boolean {
  for (let child = mark.parent?.firstChild; child; child = child.nextSibling) {
    if (child.name === 'Task') return true
  }
  return false
}

/** 代码块正文：首尾围栏之间的原始文本，复制时按行拼回去。 */
function codeBody(state: EditorState, first: number, last: number): string {
  const lines: string[] = []
  for (let number = first + 1; number < last; number += 1) lines.push(state.doc.line(number).text)
  return lines.join('\n')
}

/**
 * 给代码正文上色。
 *
 * 词法扫描吃的是「整块代码」，偏移自带换行；而 mark 装饰不能跨行，所以这里
 * 按行的偏移区间把每个 token 切成若干段，逐行挂上 cm-tok-*。
 */
function paintCode(state: EditorState, c: Collector, lang: string, first: number, last: number): void {
  if (last - first < 2) return

  const lines: { from: number; length: number; start: number }[] = []
  let offset = 0
  const text: string[] = []
  for (let number = first + 1; number < last; number += 1) {
    const line = state.doc.line(number)
    lines.push({ from: line.from, length: line.text.length, start: offset })
    text.push(line.text)
    offset += line.text.length + 1
  }

  let index = 0
  for (const token of highlightCode(text.join('\n'), lang)) {
    // 行内偏移是递增的，指针跟着往前走就行，不必每段都从头找
    while (index < lines.length - 1 && token.from >= lines[index].start + lines[index].length + 1) {
      index += 1
    }

    for (let cursor = index; cursor < lines.length; cursor += 1) {
      const line = lines[cursor]
      if (line.start >= token.to) break
      const head = Math.max(token.from, line.start) - line.start
      const tail = Math.min(token.to, line.start + line.length) - line.start
      if (head < tail) c.style(line.from + head, line.from + tail, `cm-tok-${token.cls}`)
    }
  }
}

type Collector = {
  readonly out: Range<Decoration>[]
  line(pos: number, cls: string): void
  hide(from: number, to: number): void
  style(from: number, to: number, cls: string): void
  marker(from: number, to: number, active: boolean): void
}

function collector(): Collector {
  const out: Range<Decoration>[] = []
  const seen = new Set<string>()

  return {
    out,
    line(pos, cls) {
      const key = `${pos}|${cls}`
      if (seen.has(key)) return
      seen.add(key)
      out.push(Decoration.line({ class: cls }).range(pos))
    },
    hide(from, to) {
      if (from < to) out.push(HIDDEN.range(from, to))
    },
    style(from, to, cls) {
      if (from < to) out.push(Decoration.mark({ class: cls }).range(from, to))
    },
    marker(from, to, active) {
      if (from >= to) return
      if (active) out.push(Decoration.mark({ class: 'cm-md-mark' }).range(from, to))
      else out.push(HIDDEN.range(from, to))
    }
  }
}

function decorate(
  state: EditorState,
  ranges: readonly { from: number; to: number }[],
  scope: NoteScope
): DecorationSet {
  // 源码模式：一个装饰都不产出，整篇就是原始 markdown
  if (state.field(sourceMode)) return Decoration.none

  const nowrap = state.field(codeWrap)
  const c = collector()
  // 代码区间：`==` 落在这里面只是普通字符，不能当高亮读
  const code: { from: number; to: number }[] = []
  const hit = (from: number, to: number): boolean => selectionHits(state, from, to)
  const onLine = (pos: number): boolean => lineActive(state, pos)
  /** 光标是不是正停在这个行内语法自己身上（而不是它内部的某一段语法）。 */
  const own = (node: SyntaxNode): boolean => hit(node.from, node.to) && innermost(node, hit) === node

  const paint = (ref: SyntaxNodeRef): boolean | void => {
    const { node, name } = ref
    const line = state.doc.lineAt(node.from)

    // 图像：整条语法换成一个块，光标碰到它才露出 `![说明](目标)`。
    // 换成控件后就不再往里走——说明文字里可能还嵌着强调语法，套上去只会打架
    if (name === 'Image') {
      if (own(node)) return false
      const syntax = parseImage(state.sliceDoc(node.from, node.to))
      if (!syntax) return false
      const widget = new ImageWidget(syntax, imageSource(scope, syntax.src), scope)
      c.out.push(Decoration.replace({ widget }).range(node.from, node.to))
      return false
    }

    if (/^ATXHeading[1-6]$/.test(name)) {
      // 标题是块级标记，光标只能停在整行上：一旦落在这一行就整段退回纯文本，
      // 字号、字重与二级标题的底线一并撤掉，露出来的 `#` 与正文同色同高
      const live = onLine(line.from)
      if (!live) c.line(line.from, `cm-md-h${name.slice(-1)}`)
      const mark = node.firstChild
      if (mark?.name === 'HeaderMark') {
        const end = skipSpace(state, mark.to)
        c.marker(mark.from, end, live)
      }
      return
    }

    if (name === 'FencedCode') {
      code.push({ from: node.from, to: node.to })
      const fence = marksOf(node)
      const first = state.doc.lineAt(node.from)
      const last = state.doc.lineAt(node.to)
      const open = fence[0]
      const info = open?.nextSibling
      const lang = info?.name === 'CodeInfo' ? state.sliceDoc(info.from, info.to).trim() : ''

      // 图像布局：整块由 blocks.ts 换成拼版，这里不能重复收起围栏；
      // 光标停在围栏行时拼版已经让位，照常按代码块画，改起来有底色有高亮
      const revealing = open !== undefined && onLine(open.from)
      if (state.field(imageLayoutOn) && !revealing && layoutOf(lang)) return
      // 光标落到起始围栏那一行就整块退回源码（要能改语言、加长围栏），否则收成顶栏
      const source = open !== undefined && onLine(open.from)
      const titled = !source && open !== undefined && last.number - first.number >= 2
      const wrapped = !nowrap.includes(node.from)
      const body = wrapped ? 'cm-md-codeblock' : 'cm-md-codeblock cm-md-code-nowrap'

      for (let number = first.number; number <= last.number; number += 1) {
        if (titled && number === first.number) continue
        c.line(state.doc.line(number).from, body)
      }
      c.line(last.from, 'cm-md-code-end')

      // 正文离顶栏多留一点空隙：顶栏本身就有一条分隔线，文字贴上去会显得挤
      if (titled) c.line(state.doc.line(first.number + 1).from, 'cm-md-code-pad-top')

      if (titled) {
        c.line(first.from, 'cm-md-code-head')
        c.out.push(
          Decoration.replace({
            widget: new CodeHeadWidget(lang, codeBody(state, first.number, last.number), node.from, wrapped)
          }).range(first.from, first.to)
        )
      } else {
        c.line(first.from, 'cm-md-code-start')
      }

      // 正文上色：整块按词法扫一遍，再拆到每一行上（mark 装饰不能跨行）。
      // 围栏行露出来时正文照旧上色——那是在改围栏，不是在看源码
      paintCode(state, c, lang, first.number, last.number)

      // 源码形态整段都露着围栏，不必再逐根收起
      if (source) return

      fence.forEach((mark) => {
        const onFence = state.doc.lineAt(mark.from)
        if (onLine(mark.from)) return
        if (titled && mark === open) return
        // 收起围栏那一行，只留一条细窄的底色作为代码块的上下边
        c.line(onFence.from, 'cm-md-fence')
        c.hide(mark.from, mark.to)
        const next = mark.nextSibling
        if (next?.name === 'CodeInfo') c.hide(next.from, next.to)
      })
      return
    }

    if (name === 'HorizontalRule') {
      if (onLine(node.from)) return
      const widget = Decoration.replace({ widget: new RuleWidget() }).range(line.from, line.to)
      c.out.push(widget)
      return
    }

    if (name === 'Table') {
      // 渲染态的表格由 blocks.ts 换成块控件；这里只管光标在表里时的源码外观
      if (!rangeActive(state, node.from, node.to)) return
      const first = state.doc.lineAt(node.from).number
      const last = state.doc.lineAt(node.to).number
      for (let number = first; number <= last; number += 1) {
        c.line(state.doc.line(number).from, 'cm-md-table-source')
      }
      return
    }

    if (name === 'QuoteMark') {
      // 引用是整块语法：光标进到其中任意一行，整块一起退回原文，竖线才不会
      // 断成一截一截；露出来的 `>` 与正文同色同高
      const root = quoteRoot(node)
      const live = rangeActive(state, root.from, root.to)
      if (!live) {
        const depth = Math.min(quoteDepth(node), 3)
        c.line(line.from, depth > 1 ? `cm-md-quote cm-md-quote-${depth}` : 'cm-md-quote')
      }
      c.marker(node.from, skipSpace(state, node.to), live)
      return
    }

    if (name === 'TaskMarker') {
      const task = taskStateOf(state.sliceDoc(node.from, node.to))
      if (onLine(node.from)) {
        c.style(node.from, node.to, 'cm-md-mark')
        return
      }

      c.out.push(
        Decoration.replace({ widget: new TaskWidget(task, node.from, node.to) }).range(node.from, node.to)
      )

      // 已放弃：标记之后的那段正文整条划掉，扫一眼就知道这一项不做了
      if (task === 'abandoned') {
        const end = node.parent?.name === 'Task' ? node.parent.to : node.to
        c.style(skipSpace(state, node.to), end, 'cm-md-void')
      }
      return
    }

    if (name === 'ListMark') {
      const end = skipSpace(state, node.to)
      const live = onLine(node.from)
      // 列表整体右移半格，圆点与正文都不贴着左边线；嵌套层级仍由原文空格表达
      c.line(line.from, 'cm-md-list')

      // 任务项的圆点由复选框顶替，两个标记同时出现会挤出一段空白
      if (isTaskItem(node)) {
        if (live) c.style(node.from, node.to, 'cm-md-bullet-raw')
        else c.hide(node.from, end)
        return
      }

      const text = state.sliceDoc(node.from, node.to)
      if (!live && /^[-*+]$/.test(text)) {
        c.out.push(Decoration.replace({ widget: new BulletWidget() }).range(node.from, node.to))
      } else {
        c.style(node.from, node.to, 'cm-md-bullet-raw')
      }
      return
    }

    if (name === 'Link') {
      const marks = marksOf(node)
      const url = node.getChild('URL')
      // 站内链接（相对路径、mailto 等）点开没有去处：颜色照旧，但不给手型光标
      const web = url !== null && isWebLink(state.sliceDoc(url.from, url.to))
      const cls = web ? 'cm-md-link' : 'cm-md-link cm-md-link-inert'
      const live = own(node)
      if (marks.length >= 2) {
        const text = marks[0]
        const close = marks[1]
        if (text && close) {
          if (live) {
            // 碰到这个链接：`[…]()` 全部露出来，标签退回纯文本
            c.style(text.to, close.from, 'cm-md-plain')
            marks.forEach((mark) => c.style(mark.from, mark.to, 'cm-md-mark'))
          } else {
            c.style(text.to, close.from, cls)
            c.hide(text.from, text.to)
            c.hide(close.from, node.to)
          }
        }
      }
      return
    }

    // 正文里的裸链接：GFM 会给 http(s):// 开头的文本单独一个 URL 节点，
    // 它没有语法符号要收，直接上同一套链接样式，点开也一样。
    // 语法树不认中文标点，地址可能一路吞到句子后面，样式只铺到真正的结尾
    if (name === 'URL') {
      // 链接目标里的地址属于被收起的那一段，不再重复上样式
      if (node.parent?.name === 'Link') return
      const length = webLinkLength(state.sliceDoc(node.from, node.to))
      if (length === 0) return
      const live = own(node)
      c.style(node.from, node.from + length, live ? 'cm-md-plain' : 'cm-md-link')
      return
    }

    // `<https://x>`：尖括号只是标记，收起后剩下的就是一条链接
    if (name === 'Autolink') {
      const live = own(node)
      marksOf(node).forEach((mark) => c.marker(mark.from, mark.to, live))
      return
    }

    const inline = INLINE[name]
    if (inline) {
      if (name === 'InlineCode') code.push({ from: node.from, to: node.to })
      const marks = marksOf(node)
      const inner = innerOf(node)
      const live = own(node)
      // 碰到就整条退回纯文本：不加粗、不倾斜、不加删除线、不套代码底
      c.style(inner.from, inner.to, live ? 'cm-md-plain' : inline)
      marks.forEach((mark) => c.marker(mark.from, mark.to, live))
    }
  }

  ranges.forEach((range) => {
    syntaxTree(state).iterate({ from: range.from, to: range.to, enter: paint })
    paintHighlights(state, range.from, range.to, hit, code, c)
  })
  return Decoration.set(c.out, true)
}

/** 视口与选区变化都重算：光标走到哪一行，哪一行就换回原文。 */
export function livePreview(scope: NoteScope): Extension {
  return [
    codeWrap,
    sourceMode,
    imageLayoutOn,
    noteBlocks(scope),
    ViewPlugin.fromClass(
      class {
        decorations: DecorationSet

        constructor(view: EditorView) {
          this.decorations = decorate(view.state, view.visibleRanges, scope)
        }

        update(update: ViewUpdate) {
          if (
            update.docChanged ||
            update.selectionSet ||
            update.viewportChanged ||
            update.state.field(codeWrap) !== update.startState.field(codeWrap) ||
            update.state.field(sourceMode) !== update.startState.field(sourceMode) ||
            update.state.field(imageLayoutOn) !== update.startState.field(imageLayoutOn) ||
            syntaxTree(update.state) !== syntaxTree(update.startState)
          ) {
            this.decorations = decorate(update.state, update.view.visibleRanges, scope)
          }
        }
      },
      { decorations: (value) => value.decorations }
    )
  ]
}
