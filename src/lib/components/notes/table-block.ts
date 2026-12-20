import { EditorView, WidgetType } from '@codemirror/view'

/**
 * 表格的渲染态。
 *
 * 原文是一段等宽文本，直接照着看列对不齐；这里把整块换成真正的 <table>。
 * 光标进到表里（包括点一下表格）就退回源码，改完移开光标再变回来——和标题、
 * 引用那几处的规矩一致。
 */

type Align = 'left' | 'center' | 'right'

interface ParsedTable {
  readonly header: string[]
  readonly align: Align[]
  readonly rows: string[][]
}

/** 单元格之间的竖线；`\|` 是转义出来的普通字符，不能当分隔符。 */
const SEPARATOR = /(?<!\\)\|/

function cellsOf(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '')
  return trimmed.split(SEPARATOR).map((cell) => cell.trim().replace(/\\\|/g, '|'))
}

/** 分隔行里的冒号决定整列的对齐；没写冒号的列按居中排。 */
function alignOf(cell: string): Align {
  const head = cell.startsWith(':')
  const tail = cell.endsWith(':')
  if (head && tail) return 'center'
  if (tail) return 'right'
  return head ? 'left' : 'center'
}

/** 第二行必须是 `|---|---|` 那样的分隔行，否则不是表格。 */
const DELIMITER = /^:?-+:?$/

export function parseTable(source: string): ParsedTable | null {
  const lines = source.split('\n').filter((line) => line.trim() !== '')
  if (lines.length < 2) return null

  const delimiter = cellsOf(lines[1] ?? '')
  if (delimiter.length === 0 || !delimiter.every((cell) => DELIMITER.test(cell))) return null

  const header = cellsOf(lines[0] ?? '')
  if (header.length === 0) return null

  // 列数以表头为准：各行多出来的格子丢掉、少的补空，表格才不会歪
  const rows = lines.slice(2).map((line) => {
    const row = cellsOf(line)
    return header.map((_, index) => row[index] ?? '')
  })

  return { header, align: header.map((_, index) => alignOf(delimiter[index] ?? '')), rows }
}

/** 单元格里常见的几种行内语法：代码、粗体、删除线、斜体、链接。 */
const INLINE = /`([^`]+)`|\*\*([^*]+)\*\*|~~([^~]+)~~|\*([^*]+)\*|\[([^\]]*)\]\([^)]*\)/g

function spanOf(cls: string, text: string): HTMLElement {
  const node = document.createElement('span')
  node.className = cls
  node.textContent = text
  return node
}

function emphasis(match: RegExpExecArray): HTMLElement | null {
  const [code, strong, strike, em, link] = match.slice(1)
  if (code !== undefined) return spanOf('cm-md-code', code)
  if (strong !== undefined) {
    const node = document.createElement('strong')
    node.textContent = strong
    return node
  }
  if (strike !== undefined) return spanOf('cm-md-strike', strike)
  if (em !== undefined) {
    const node = document.createElement('em')
    node.textContent = em
    return node
  }
  if (link !== undefined) return spanOf('cm-md-link cm-md-link-inert', link)
  return null
}

/** 单元格内容按行内语法拼成一段 DOM；链接只保留样式，点开交给正文里的链接处理。 */
function fillCell(cell: HTMLElement, text: string): void {
  INLINE.lastIndex = 0
  let at = 0
  let match: RegExpExecArray | null

  while ((match = INLINE.exec(text)) !== null) {
    if (match.index > at) cell.append(text.slice(at, match.index))
    cell.append(emphasis(match) ?? match[0])
    at = match.index + match[0].length
  }
  if (at < text.length) cell.append(text.slice(at))
}

function rowOf(cells: readonly string[], tag: 'th' | 'td', align: readonly Align[]): HTMLTableRowElement {
  const row = document.createElement('tr')
  cells.forEach((text, index) => {
    const cell = document.createElement(tag)
    cell.style.textAlign = align[index] ?? 'center'
    fillCell(cell, text)
    row.append(cell)
  })
  return row
}

export class TableWidget extends WidgetType {
  constructor(
    private readonly source: string,
    private readonly from: number
  ) {
    super()
  }

  override eq(other: TableWidget): boolean {
    return other.source === this.source && other.from === this.from
  }

  override get estimatedHeight(): number {
    return 140
  }

  toDOM(view: EditorView): HTMLElement {
    const block = document.createElement('div')
    block.className = 'cm-md-table-block'

    const parsed = parseTable(this.source)
    if (!parsed) return block

    // 列多时只在这里横向滚动，表格宽度不会把正文撑出可编辑区
    const scroll = document.createElement('div')
    scroll.className = 'cm-md-table-scroll'

    const table = document.createElement('table')
    table.className = 'cm-md-table'

    const head = document.createElement('thead')
    head.append(rowOf(parsed.header, 'th', parsed.align))

    const body = document.createElement('tbody')
    parsed.rows.forEach((row) => body.append(rowOf(row, 'td', parsed.align)))

    table.append(head, body)
    scroll.append(table)
    block.append(scroll)

    // 点到格子上才把光标放进表格开头：装饰层随即退回源码，改完移开又变回来。
    // 落在滚动条、表格外空白处的事件一律放过——那些位置本来没有格子可点，
    // 收掉渲染态只会让滚动条刚按下就消失，横向溢出就再也拖不动了
    block.onmousedown = (event) => {
      if (!table.contains(event.target as Node)) return

      event.preventDefault()
      // 编辑器自己也会按坐标挪光标，那会把刚放进去的位置又冲掉
      event.stopPropagation()
      view.dispatch({ selection: { anchor: this.from } })
      view.focus()
    }

    return block
  }

  override ignoreEvent(): boolean {
    return true
  }
}
