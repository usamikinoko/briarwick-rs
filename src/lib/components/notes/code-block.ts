import { StateEffect, StateField } from '@codemirror/state'
import { EditorView, WidgetType } from '@codemirror/view'

/**
 * 代码块的顶栏与换行开关。
 *
 * 顶栏是挂在起始围栏那一行上的行内控件：左边显示语言，右边两个方块按钮，
 * 一个复制原文，一个在「折行」与「单行 + 横向滚动」之间切换。开关状态按
 * 代码块起始位置记在 StateField 里，编辑时随文档位移一起映射。
 */

export const toggleCodeWrap = StateEffect.define<number>()

/** 记录「取消折行」的代码块起始位置；默认折行，所以空集合就是全部折行。 */
export const codeWrap = StateField.define<readonly number[]>({
  create: () => [],
  update(value, tr) {
    let next = value
    if (tr.docChanged && value.length > 0) {
      next = value.map((pos) => tr.changes.mapPos(pos, 1))
    }
    for (const effect of tr.effects) {
      if (!effect.is(toggleCodeWrap)) continue
      const pos = effect.value
      next = next.includes(pos) ? next.filter((item) => item !== pos) : [...next, pos]
    }
    return next
  }
})

const stroke = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"'

const COPY_ICON = `<svg viewBox="0 0 24 24" ${stroke}><rect width="13" height="13" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>`

const CHECK_ICON = `<svg viewBox="0 0 24 24" ${stroke}><path d="M20 6 9 17l-5-5"/></svg>`

/** 折行中：长行在右端折回下一行，箭头表示「绕回来」。 */
const WRAP_ICON = `<svg viewBox="0 0 24 24" ${stroke}><path d="M3 6h18"/><path d="M3 12h15a3 3 0 1 1 0 6h-4"/><path d="m16 16-2 2 2 2"/><path d="M3 18h7"/></svg>`

/** 不折行：中间那条一直冲出去，箭头探出上下两行之外，表示靠横向滚动接着看。 */
const NOWRAP_ICON = `<svg viewBox="0 0 24 24" ${stroke}><path d="M3 6h14"/><path d="M3 18h14"/><path d="M3 12h12"/><path d="m14 9 5 3-5 3"/></svg>`

/**
 * 气泡是全局单例，控件销毁时必须把监听撤掉，否则每滚一次就积一份。
 * 控件节点上带着 handle，销毁时按节点收回。
 */
const tips = new WeakMap<HTMLElement, { destroy(): void }>()

let bubble: HTMLDivElement | null = null

function ensureBubble(): HTMLDivElement {
  if (bubble) return bubble
  const element = document.createElement('div')
  element.className = 'bw-tip'
  element.setAttribute('role', 'tooltip')
  document.body.appendChild(element)
  bubble = element
  return element
}

function attachTip(node: HTMLElement, label: string): { destroy(): void } {
  let timer: ReturnType<typeof setTimeout> | null = null
  let visible = false

  const place = (): void => {
    const element = ensureBubble()
    const rect = node.getBoundingClientRect()
    element.textContent = label
    element.style.visibility = 'hidden'
    element.classList.add('is-open')
    const size = element.getBoundingClientRect()
    const above = rect.top - 36
    const below = window.innerHeight - rect.bottom - 8
    const placement = above >= size.height || above > below ? 'top' : 'bottom'
    element.dataset.placement = placement
    const center = rect.left + rect.width / 2
    const left = Math.min(
      Math.max(center - size.width / 2, 8),
      window.innerWidth - 8 - size.width
    )
    const arrow = Math.min(Math.max(center - left, 10), size.width - 10)
    element.style.setProperty('--tip-arrow-x', `${Math.round(arrow)}px`)
    const top =
      placement === 'bottom' ? rect.bottom + 8 : rect.top - size.height - 8
    element.style.left = `${Math.round(left)}px`
    element.style.top = `${Math.round(Math.max(top, 36))}px`
    element.style.visibility = ''
  }

  const show = (): void => {
    visible = true
    place()
    requestAnimationFrame(() => {
      if (visible) bubble?.classList.add('is-visible')
    })
  }

  const hide = (): void => {
    visible = false
    if (timer) {
      clearTimeout(timer)
      timer = null
    }
    if (!bubble) return
    bubble.classList.remove('is-visible')
    bubble.classList.remove('is-open')
  }

  const onEnter = (): void => {
    if (timer) clearTimeout(timer)
    timer = setTimeout(show, 320)
  }

  node.addEventListener('mouseenter', onEnter)
  node.addEventListener('mouseleave', hide)
  node.addEventListener('focus', show)
  node.addEventListener('blur', hide)
  node.addEventListener('mousedown', hide)

  return {
    destroy(): void {
      hide()
      node.removeEventListener('mouseenter', onEnter)
      node.removeEventListener('mouseleave', hide)
      node.removeEventListener('focus', show)
      node.removeEventListener('blur', hide)
      node.removeEventListener('mousedown', hide)
    }
  }
}

function actionButton(icon: string, label: string): HTMLButtonElement {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'cm-md-code-action'
  button.setAttribute('aria-label', label)
  button.innerHTML = icon
  tips.set(button, attachTip(button, label))
  return button
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

export class CodeHeadWidget extends WidgetType {
  constructor(
    private readonly lang: string,
    private readonly code: string,
    private readonly start: number,
    private readonly wrapped: boolean
  ) {
    super()
  }

  override eq(other: CodeHeadWidget): boolean {
    return (
      other.start === this.start &&
      other.wrapped === this.wrapped &&
      other.lang === this.lang &&
      other.code === this.code
    )
  }

  override get estimatedHeight(): number {
    return 32
  }

  toDOM(view: EditorView): HTMLElement {
    const bar = document.createElement('div')
    bar.className = 'cm-md-code-bar'
    // 顶栏不是正文：点在这里不该把光标挪进围栏行
    bar.onmousedown = (event) => event.preventDefault()

    const lang = document.createElement('span')
    lang.className = 'cm-md-code-lang'
    lang.textContent = this.lang || 'code'

    const actions = document.createElement('div')
    actions.className = 'cm-md-code-actions'

    const copy = actionButton(COPY_ICON, '复制代码')
    copy.onclick = () => {
      void copyText(this.code).then((ok) => {
        if (!ok) return
        copy.innerHTML = CHECK_ICON
        window.setTimeout(() => {
          copy.innerHTML = COPY_ICON
        }, 1200)
      })
    }

    // 图标与文案都跟着状态走：看着是「不折行」时，点下去才是折行。
    // 颜色不动——两个状态用两种图形区分就够了，换色反而像另一个按钮
    const wrap = actionButton(
      this.wrapped ? WRAP_ICON : NOWRAP_ICON,
      this.wrapped ? '取消自动折行' : '启用自动折行'
    )
    wrap.onclick = () => view.dispatch({ effects: toggleCodeWrap.of(this.start) })

    actions.append(copy, wrap)
    bar.append(lang, actions)
    return bar
  }

  override destroy(dom: HTMLElement): void {
    dom.querySelectorAll<HTMLElement>('.cm-md-code-action').forEach((node) => {
      tips.get(node)?.destroy()
      tips.delete(node)
    })
  }

  override ignoreEvent(): boolean {
    return true
  }
}
