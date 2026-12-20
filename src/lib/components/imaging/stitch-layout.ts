/**
 * 拼接布局与几何：预设五套排法，首图定基准，其余图按它对齐。
 *
 * 上下拼对齐首图的宽、左右拼对齐首图的高，另一条边随各自比例走，
 * 所以几块拼缝天然严丝合缝；田字要铺满四格，非格内比例的图居中裁切。
 */

export type StitchLayoutId = 'v2' | 'v3' | 'h2' | 'h3' | 'grid4'

/** 缩略图里的四元组：x、y、宽、高，画在 20×20 的格里。 */
type Glyph = readonly (readonly [number, number, number, number])[]

export interface StitchLayout {
  readonly id: StitchLayoutId
  readonly name: string
  readonly cols: number
  readonly rows: number
  readonly glyph: Glyph
}

const V3: Glyph = [
  [2, 2, 16, 4.4],
  [2, 7.8, 16, 4.4],
  [2, 13.6, 16, 4.4]
]

const H3: Glyph = [
  [2, 2, 4.4, 16],
  [7.8, 2, 4.4, 16],
  [13.6, 2, 4.4, 16]
]

export const STITCH_LAYOUTS: readonly StitchLayout[] = [
  {
    id: 'v2',
    name: '双图上下',
    cols: 1,
    rows: 2,
    glyph: [
      [2, 2, 16, 7],
      [2, 11, 16, 7]
    ]
  },
  { id: 'v3', name: '三图上下', cols: 1, rows: 3, glyph: V3 },
  {
    id: 'h2',
    name: '双图左右',
    cols: 2,
    rows: 1,
    glyph: [
      [2, 2, 7, 16],
      [11, 2, 7, 16]
    ]
  },
  { id: 'h3', name: '三图左右', cols: 3, rows: 1, glyph: H3 },
  {
    id: 'grid4',
    name: '四图田字',
    cols: 2,
    rows: 2,
    glyph: [
      [2, 2, 7, 7],
      [11, 2, 7, 7],
      [2, 11, 7, 7],
      [11, 11, 7, 7]
    ]
  }
]

/** 一次最多拼几张：与田字的格数一致，再多的图没有位置。 */
export const STITCH_LIMIT = 4

/** 画布上限：浏览器给单边与总像素都设了槛，超了会直接出空白。 */
const MAX_SIDE = 8192
const MAX_PIXELS = 32_000_000

export interface StitchSize {
  readonly width: number
  readonly height: number
}

export interface StitchCell {
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
  /** 需要居中裁切时的源图区域；null 表示整张按比例铺进格子。 */
  readonly crop: { readonly x: number; readonly y: number; readonly w: number; readonly h: number } | null
}

export interface StitchPlan {
  readonly width: number
  readonly height: number
  /** 取了几张图：布局格数多于图片时只有前几张有内容。 */
  readonly used: number
  readonly cells: readonly StitchCell[]
}

export function layoutOf(id: StitchLayoutId): StitchLayout {
  return STITCH_LAYOUTS.find((layout) => layout.id === id) ?? STITCH_LAYOUTS[0]
}

/** 一张图铺进格子：取能盖满格子的最大缩放，再把溢出的那条边居中裁掉。 */
function cover(size: StitchSize, w: number, h: number): StitchCell['crop'] {
  const scale = Math.max(w / size.width, h / size.height)
  const cw = Math.min(size.width, w / scale)
  const ch = Math.min(size.height, h / scale)
  return { x: (size.width - cw) / 2, y: (size.height - ch) / 2, w: cw, h: ch }
}

/** 超出画布能力时整体等比缩小，排法不变，只是像素少一档。 */
function budget(width: number, height: number): number {
  const factor = Math.min(1, MAX_SIDE / Math.max(width, height), Math.sqrt(MAX_PIXELS / (width * height)))
  return Number.isFinite(factor) && factor > 0 ? factor : 1
}

/** 落格：每条边各自取整，相邻两块共享同一条整数边，拼缝不会透出底色。 */
function scaleCells(cells: readonly StitchCell[], factor: number): StitchCell[] {
  if (factor === 1) return cells.map((cell) => ({ ...cell, x: Math.round(cell.x), y: Math.round(cell.y) }))

  return cells.map((cell) => {
    const x = Math.round(cell.x * factor)
    const y = Math.round(cell.y * factor)
    const right = Math.round((cell.x + cell.w) * factor)
    const bottom = Math.round((cell.y + cell.h) * factor)
    return { x, y, w: Math.max(1, right - x), h: Math.max(1, bottom - y), crop: cell.crop }
  })
}

export function planStitch(sizes: readonly StitchSize[], layout: StitchLayout): StitchPlan | null {
  const first = sizes[0]
  if (!first || !first.width || !first.height) return null

  const take = sizes.slice(0, Math.min(STITCH_LIMIT, layout.cols * layout.rows))

  if (layout.cols === 1 || layout.rows === 1) {
    const vertical = layout.cols === 1
    const cells: StitchCell[] = []
    let offset = 0

    for (const size of take) {
      const w = vertical ? first.width : Math.max(1, Math.round((size.width * first.height) / size.height))
      const h = vertical ? Math.max(1, Math.round((size.height * first.width) / size.width)) : first.height
      cells.push({ x: vertical ? 0 : offset, y: vertical ? offset : 0, w, h, crop: null })
      offset += vertical ? h : w
    }

    return vertical
      ? finish(cells, first.width, offset)
      : finish(cells, offset, first.height)
  }

  const cells: StitchCell[] = []
  take.forEach((size, index) => {
    cells.push({
      x: (index % layout.cols) * first.width,
      y: Math.floor(index / layout.cols) * first.height,
      w: first.width,
      h: first.height,
      crop: cover(size, first.width, first.height)
    })
  })

  return finish(cells, first.width * layout.cols, first.height * layout.rows)
}

function finish(cells: StitchCell[], width: number, height: number): StitchPlan {
  const factor = budget(width, height)
  return {
    width: Math.max(1, Math.round(width * factor)),
    height: Math.max(1, Math.round(height * factor)),
    used: cells.length,
    cells: scaleCells(cells, factor)
  }
}
