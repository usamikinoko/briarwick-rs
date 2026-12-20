import type { NoteScope } from '@ipc/contract'
import { EditorView, WidgetType } from '@codemirror/view'
import { noteMediaUrl } from '$lib/utils/media'
import { attachImageMenu } from './image-menu'

/** 一条图像语法：方括号里是说明文字，圆括号里是目标。 */
export interface ImageSyntax {
  readonly alt: string
  readonly src: string
}

/** `![说明](目标 "可选标题")`；网络地址与相对路径一视同仁。 */
const PATTERN = /^!\[([^\]]*)\]\(\s*<?([^)>\s]+)>?(?:\s+["'][^"']*["'])?\s*\)$/

export function parseImage(text: string): ImageSyntax | null {
  const match = PATTERN.exec(text.trim())
  if (!match) return null
  const src = (match[2] ?? '').trim()
  if (!src) return null
  return { alt: (match[1] ?? '').trim(), src }
}

/** 远程地址与内联数据原样交给浏览器，其余按相对笔记根目录的附件处理。 */
const EXTERNAL = /^(?:https?:|data:|blob:)/i

/** 附件请求走主进程的受控协议；宽度给到 1600，2x 屏上放大看也不糊。 */
export function imageSource(scope: NoteScope, src: string): string {
  if (EXTERNAL.test(src)) return src

  return noteMediaUrl(scope, src.replace(/^\.\//, ''), 1600)
}

/** 渲染态的一张图：居中、按行宽铺开、竖图按高度上限截断，说明文字在下方。 */
export class ImageWidget extends WidgetType {
  constructor(
    private readonly syntax: ImageSyntax,
    private readonly source: string,
    private readonly scope: NoteScope
  ) {
    super()
  }

  override eq(other: ImageWidget): boolean {
    return (
      other.source === this.source &&
      other.scope === this.scope &&
      other.syntax.alt === this.syntax.alt
    )
  }

  toDOM(view: EditorView): HTMLElement {
    const figure = document.createElement('span')
    figure.className = 'cm-md-image'

    const image = document.createElement('img')
    image.src = this.source
    image.alt = this.syntax.alt
    image.draggable = false
    image.decoding = 'async'
    attachImageMenu(image, this.scope, this.syntax.src)
    // 图片解码完才知道真实高度，行高得让编辑器重新量一次，否则下方内容会跳
    image.addEventListener('load', () => view.requestMeasure(), { once: true })
    figure.append(image)

    if (this.syntax.alt) {
      const caption = document.createElement('span')
      caption.className = 'cm-md-image-caption'
      caption.textContent = this.syntax.alt
      figure.append(caption)
    }

    return figure
  }
}
