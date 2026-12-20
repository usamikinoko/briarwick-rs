/**
 * 裁剪参数的形状与几何换算。
 *
 * 这里只有纯函数：面板改参数、画布拖框，两边算出来的都是同一个 Rect，
 * 换算规则集中在一处，改一处不会和另一处对不上。
 */

export type CropShape = 'rect' | 'circle'

/** 自定义取尺寸的两种方式：给比例，还是给最终的像素宽高。 */
export type CustomMode = 'ratio' | 'pixel'

export interface Rect {
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
}

export interface CropParams {
  shape: CropShape
  /** 比例预设的 id，或 `custom`。 */
  ratio: string
  custom: CustomMode
  ratioW: number
  ratioH: number
  pixelW: number
  pixelH: number
  radius: number
  compress: boolean
  /** 压缩目标字节数。 */
  limit: number
}

export interface RatioPreset {
  readonly id: string
  readonly name: string
  readonly w: number
  readonly h: number
}

/** 47:20 就是 2.35:1，宽幅横图与手机长图之外最常要的那一档。 */
export const RATIO_PRESETS: readonly RatioPreset[] = [
  { id: '1:1', name: '1:1', w: 1, h: 1 },
  { id: '1:2', name: '1:2', w: 1, h: 2 },
  { id: '2:1', name: '2:1', w: 2, h: 1 },
  { id: '4:3', name: '4:3', w: 4, h: 3 },
  { id: '3:4', name: '3:4', w: 3, h: 4 },
  { id: '16:9', name: '16:9', w: 16, h: 9 },
  { id: '9:16', name: '9:16', w: 9, h: 16 },
  { id: '47:20', name: '47:20', w: 47, h: 20 }
]

export const CUSTOM_RATIO = 'custom'

export const RATIO_OPTIONS: readonly { readonly id: string; readonly name: string }[] = [
  ...RATIO_PRESETS.map((preset) => ({ id: preset.id, name: preset.name })),
  { id: CUSTOM_RATIO, name: '自定义' }
]

export const COMPRESS_LIMITS: readonly { readonly id: string; readonly name: string; readonly bytes: number }[] = [
  { id: '2mb', name: '2 MB', bytes: 2 * 1024 * 1024 },
  { id: '1mb', name: '1 MB', bytes: 1024 * 1024 },
  { id: '512kb', name: '512 KB', bytes: 512 * 1024 }
]

export const DEFAULT_PARAMS: CropParams = {
  shape: 'rect',
  ratio: '1:1',
  custom: 'ratio',
  ratioW: 4,
  ratioH: 3,
  pixelW: 800,
  pixelH: 600,
  radius: 240,
  compress: false,
  limit: 1024 * 1024
}

/** 选框相对画面的留白：贴到边上不好抓角上的手柄。 */
const FILL = 0.86

/** 边框最窄也有 16px，再小就既抓不住也看不清。 */
const MIN_SIDE = 16

/** 输入框可能给出空值、负数或 NaN，一律收成 >= 1 的整数。 */
export function positive(value: unknown, fallback = 1): number {
  const number = Math.round(Number(value))
  return Number.isFinite(number) && number >= 1 ? number : fallback
}

/** 当前参数要求的宽高比（宽/高）；正圆恒为 1。 */
export function aspectOf(params: CropParams): number {
  if (params.shape === 'circle') return 1

  if (params.ratio === CUSTOM_RATIO) {
    if (params.custom === 'pixel') return positive(params.pixelW) / positive(params.pixelH)
    return positive(params.ratioW) / positive(params.ratioH)
  }

  const preset = RATIO_PRESETS.find((item) => item.id === params.ratio) ?? RATIO_PRESETS[0]
  return preset.w / preset.h
}

/** 参数对应的初始选框：画面正中、比例正确、留一圈边。 */
export function rectFor(params: CropParams, width: number, height: number): Rect {
  const aspect = aspectOf(params)

  // 正圆按半径落：半径先夹到画面内，直径就是边长
  if (params.shape === 'circle') {
    const limit = Math.min(width, height) / 2
    const radius = Math.min(Math.max(positive(params.radius), 1), limit)
    const side = radius * 2
    return { x: (width - side) / 2, y: (height - side) / 2, w: side, h: side }
  }

  // 像素模式下用户给的就是最终尺寸，只在超出画面时等比缩小
  if (params.ratio === CUSTOM_RATIO && params.custom === 'pixel') {
    const want = { w: positive(params.pixelW), h: positive(params.pixelH) }
    const scale = Math.min(1, width / want.w, height / want.h)
    const w = want.w * scale
    const h = want.h * scale
    return { x: (width - w) / 2, y: (height - h) / 2, w, h }
  }

  let w = width * FILL
  let h = w / aspect
  if (h > height * FILL) {
    h = height * FILL
    w = h * aspect
  }
  return { x: (width - w) / 2, y: (height - h) / 2, w, h }
}

/** 把一次拖拽的结果收进画面，并保持当前比例。 */
export function fitRect(rect: Rect, aspect: number, width: number, height: number): Rect {
  let w = Math.min(Math.max(rect.w, MIN_SIDE), width)
  let h = w / aspect
  if (h > height) {
    h = height
    w = h * aspect
  }

  return {
    x: Math.min(Math.max(rect.x, 0), width - w),
    y: Math.min(Math.max(rect.y, 0), height - h),
    w,
    h
  }
}

/** 以某个中心点为基准，按比例重设一块不超出画面的框；夹边后中心会自然偏移。 */
export function centered(centerX: number, centerY: number, w: number, h: number, width: number, height: number): Rect {
  const rect = { x: centerX - w / 2, y: centerY - h / 2, w, h }
  return fitRect(rect, w / h, width, height)
}
