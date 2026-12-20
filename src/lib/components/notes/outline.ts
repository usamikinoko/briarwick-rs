import { syntaxTree } from '@codemirror/language'
import type { EditorState } from '@codemirror/state'
import type { EditorView } from '@codemirror/view'

/**
 * 悬浮目录的标题索引。
 *
 * 直接读语法树而不是逐行正则：代码块里的 `# 注释` 不会被当成标题，围栏里的
 * 内容也不会漏进来。只看 ATX 标题（`# 标题`）——实时渲染也只认这一种，
 * 目录与正文观感才对得上。
 */

export interface OutlineHeading {
  readonly level: number
  readonly text: string
  readonly pos: number
}

/** 标题文字里的行内标记：目录里要的是干净的文字，不是源码。 */
const MARKS = /\*\*|__|~~|`|==|\*|_/g

function labelOf(raw: string): string {
  return raw
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[🔴🟠🟡🟢🔵🟣]/gu, '')
    .replace(/<[^>]+>/g, '')
    .replace(MARKS, '')
    .replace(/\s*#+\s*$/, '')
    .trim()
}

export function outlineOf(state: EditorState): OutlineHeading[] {
  const headings: OutlineHeading[] = []

  syntaxTree(state).iterate({
    enter(ref) {
      const level = /^ATXHeading([1-6])$/.exec(ref.name)?.[1]
      if (!level) return

      const node = ref.node
      // 行首的井号是 HeaderMark，收起的尾井号也是，从内容起点开始截
      const start = node.firstChild?.name === 'HeaderMark' ? node.firstChild.to : node.from
      const text = labelOf(state.sliceDoc(start, node.to))
      if (text) headings.push({ level: Number(level), text, pos: node.from })

      return false
    }
  })

  return headings
}

/** 滚动到某个标题时，标题上方留出的空白。 */
const TOP_GAP = 24
/** 判定「当前标题」时，视口顶部往下让出的高度。 */
const SPY_GAP = 72

/**
 * 平滑滚动到标题。
 *
 * 不走 `EditorView.scrollIntoView`：那个只有「跳过去」，没有按钮点击该有的过渡。
 * 这里换成对滚动容器做一次 `scrollTo({behavior:'smooth'})`——它只影响这一下，
 * 不会像给容器加 `scroll-behavior` 那样连光标移动也跟着变慢。
 */
export function revealHeading(view: EditorView, pos: number): void {
  const scroller = view.scrollDOM
  const rect = scroller.getBoundingClientRect()
  const block = view.lineBlockAt(pos)
  // documentTop 是文档第 0 行在屏幕上的位置，block.top 是文档内的偏移
  const offset = view.documentTop + block.top - rect.top - TOP_GAP
  // 系统里关了动效就直着跳过去，别硬塞一段平滑滚动
  const smooth = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
  scroller.scrollTo({ top: Math.max(0, scroller.scrollTop + offset), behavior: smooth })
}

/** 当前看的是哪一级标题：视口顶部最后越过的那一个。 */
export function activeHeading(view: EditorView, headings: readonly OutlineHeading[]): number {
  if (headings.length === 0) return -1

  const rect = view.scrollDOM.getBoundingClientRect()
  const line = rect.top + SPY_GAP
  let active = 0

  for (let index = 0; index < headings.length; index += 1) {
    const block = view.lineBlockAt(headings[index].pos)
    if (view.documentTop + block.top > line) break
    active = index
  }

  return active
}
