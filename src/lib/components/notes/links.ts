import { syntaxTree } from '@codemirror/language'
import type { EditorState } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import type { SyntaxNode } from '@lezer/common'
import { bridge } from '../../bridge'
import { webLinkLength } from './link-range'
import { selectionHits, sourceMode } from './live-preview'

/**
 * 正文链接的点击行为。
 *
 * 编辑器里的链接只是文本，点下去默认只会挪光标。这里在鼠标按下时判断落点：
 * 落在一条已经渲染的链接上就交给系统浏览器打开，并拦掉默认行为，
 * 光标不会跳进这一处、链接也就不会在点开的瞬间散回 `[xx](xx)` 原文。
 * 光标本来就停在这一处（正在改地址）时点击照旧落光标，不打开浏览器。
 */

type LinkTarget = { readonly href: string; readonly from: number; readonly to: number }

/** 落点所在的链接；不是链接、或不是 http(s) 就返回 null。 */
function linkAt(state: EditorState, pos: number): LinkTarget | null {
  // 点在文字中间会落进 Text 之类的子节点，往上找几层才是 Link / URL
  let node: SyntaxNode | null = syntaxTree(state).resolveInner(pos, 1)
  for (let depth = 0; node && depth < 4; depth += 1, node = node.parent) {
    if (node.name === 'URL') {
      const text = state.sliceDoc(node.from, node.to)
      const length = webLinkLength(text)
      // 只认真正的地址那一段：中文标点之后的正文点开不该弹浏览器
      if (length === 0 || pos >= node.from + length) return null
      return { href: text.slice(0, length), from: node.from, to: node.from + length }
    }

    if (node.name === 'Link' || node.name === 'Autolink') {
      const url = node.getChild('URL')
      if (!url) return null
      const text = state.sliceDoc(url.from, url.to)
      const length = webLinkLength(text)
      return length === 0 ? null : { href: text.slice(0, length), from: node.from, to: node.to }
    }
  }
  return null
}

export const linkClicks = EditorView.domEventHandlers({
  mousedown(event, view) {
    // 只认左键单击；双击留给选区——双击链接标签就能把光标放进去改地址
    if (event.button !== 0 || event.detail > 1) return false

    // 源码模式下整篇都是原始文本：点链接是要改它，不该弹浏览器
    if (view.state.field(sourceMode)) return false

    const pos = view.posAtCoords({ x: event.clientX, y: event.clientY })
    if (pos === null) return false

    const target = linkAt(view.state, pos)
    if (!target) return false

    // 光标已经停在这一处：这是在编辑，不是要打开
    if (selectionHits(view.state, target.from, target.to)) return false

    event.preventDefault()
    void bridge.system.openExternal(target.href)
    return true
  }
})
