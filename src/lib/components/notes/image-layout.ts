import type { NoteScope } from '@ipc/contract'
import { EditorView, WidgetType } from '@codemirror/view'
import { imageSource, parseImage, type ImageSyntax } from './image-block'
import { attachImageMenu } from './image-menu'

/**
 * 图像布局：` ```image-layout-x ` 围栏块里一行一张图，整块排成定好的拼版。
 *
 * 只有 a–f 六种：a–c 是等宽横排两张到四张、d 是田字四张、e–f 是上下无缝拼接。
 * 卡片尺寸由首图定：首图按自己的比例完整显示，其余卡片与它同宽同高，比例不合就裁切。
 * 整块高度不超过正文的图像高度上限，比正文列窄就居中。
 */

interface Layout {
  /** 横向格子数；只有 1 列时才是上下拼接。 */
  readonly cols: number
  /** 纵向格子数。 */
  readonly rows: number
  /** 格子间距，0 表示无缝。 */
  readonly gap: number
}

const LAYOUTS: Record<string, Layout> = {
  a: { cols: 2, rows: 1, gap: 6 },
  b: { cols: 3, rows: 1, gap: 6 },
  c: { cols: 4, rows: 1, gap: 6 },
  d: { cols: 2, rows: 2, gap: 6 },
  e: { cols: 1, rows: 2, gap: 0 },
  f: { cols: 1, rows: 3, gap: 0 }
}

const PREFIX = 'image-layout-'

/** 围栏语言换成布局；不认识的写法一律当普通代码块，不猜。 */
export function layoutOf(lang: string): Layout | null {
  if (!lang.toLowerCase().startsWith(PREFIX)) return null
  return LAYOUTS[lang.slice(PREFIX.length).trim().toLowerCase()] ?? null
}

/** 块内逐行取图像语法：一行一张，其余行忽略。 */
export function layoutImages(body: string): ImageSyntax[] {
  const list: ImageSyntax[] = []
  for (const line of body.split('\n')) {
    const syntax = parseImage(line)
    if (syntax) list.push(syntax)
  }
  return list
}

export class ImageLayoutWidget extends WidgetType {
  constructor(
    private readonly layout: Layout,
    private readonly images: readonly ImageSyntax[],
    private readonly scope: NoteScope,
    private readonly from: number
  ) {
    super()
  }

  override eq(other: ImageLayoutWidget): boolean {
    return (
      other.layout === this.layout &&
      other.scope === this.scope &&
      other.from === this.from &&
      other.images.length === this.images.length &&
      other.images.every((image, index) => {
        const mine = this.images[index]
        return mine !== undefined && mine.src === image.src && mine.alt === image.alt
      })
    )
  }

  toDOM(view: EditorView): HTMLElement {
    const { cols, rows, gap } = this.layout

    const grid = document.createElement('div')
    grid.className = 'cm-md-il'
    grid.style.setProperty('--il-cols', String(cols))
    grid.style.setProperty('--il-gap', `${gap}px`)
    // 点到拼版就把光标放到围栏行：装饰层随即露出源码，改完移开又排回来
    grid.onmousedown = (event) => {
      // 只有左键才挪光标：右键要留给图片自己的菜单
      if (event.button !== 0) return
      event.preventDefault()
      // 编辑器自己也会按坐标挪光标，那会把刚放进去的位置又冲掉
      event.stopPropagation()
      view.dispatch({ selection: { anchor: this.from } })
      view.focus()
    }
    // 图片要解码完才知道真实比例，捕获 load 统一收一次，不必逐张挂回调
    grid.addEventListener('load', (event) => this.settle(event.target, grid, view), true)

    for (let index = 0; index < cols * rows; index += 1) {
      const cell = document.createElement('div')
      cell.className = 'cm-md-il-cell'
      const image = this.images[index]
      if (image) cell.append(this.picture(image))
      else cell.classList.add('cm-md-il-empty')
      grid.append(cell)
    }

    const block = document.createElement('div')
    block.className = 'cm-md-il-block'
    block.append(grid)

    const extra = this.images.length - cols * rows
    if (extra > 0) {
      const hint = document.createElement('p')
      hint.className = 'cm-md-il-hint'
      hint.textContent = `还有 ${extra} 张图没排进这个布局，换个更大的布局或删掉多余的`
      block.append(hint)
    }

    return block
  }

  private picture(image: ImageSyntax): HTMLImageElement {
    const node = document.createElement('img')
    node.src = imageSource(this.scope, image.src)
    node.alt = image.alt
    node.draggable = false
    node.decoding = 'async'
    attachImageMenu(node, this.scope, image.src)
    return node
  }

  /** 首图解码完才知道真实比例：卡片尺寸按它定，后面的卡片跟着一样大。 */
  private settle(target: EventTarget | null, grid: HTMLElement, view: EditorView): void {
    if (!(target instanceof HTMLImageElement) || target !== grid.querySelector('img')) return
    const ratio = target.naturalWidth / target.naturalHeight
    if (!Number.isFinite(ratio) || ratio <= 0) return

    grid.style.setProperty('--il-ar', String(ratio))
    grid.style.setProperty('--il-nat-h', `${target.naturalHeight}px`)
    view.requestMeasure()
  }

  override ignoreEvent(): boolean {
    return true
  }
}
