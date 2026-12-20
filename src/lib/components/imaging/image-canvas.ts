import type { CropShape, Rect } from './crop-params'

/**
 * 图像编辑用到的一小组 canvas 操作。
 *
 * 预览与导出吃的是同一份原图：画布上那层是缩略后的样子，导出时按原图的
 * 像素重画一遍，所以选区多小都不会因为缩放而糊掉。
 */

/** 解码：用 object URL 而不是 base64，几十兆的图也不会先变成一串字符。 */
export function decode(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob)
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(url)
      resolve(image)
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('decode-failed'))
    }
    image.src = url
  })
}

export function canvasOf(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width))
  canvas.height = Math.max(1, Math.round(height))
  return canvas
}

export function contextOf(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('no-2d-context')
  return ctx
}

export function wholeCanvas(image: HTMLImageElement): HTMLCanvasElement {
  const canvas = canvasOf(image.naturalWidth, image.naturalHeight)
  contextOf(canvas).drawImage(image, 0, 0)
  return canvas
}

/**
 * 按选区从原图 1:1 取一块；正圆时把圆以外的部分裁掉留透明，
 * 因此圆形的成品是 PNG——除非用户选了压缩，那会被压平成白底 JPEG。
 */
export function cropCanvas(image: HTMLImageElement, rect: Rect, shape: CropShape): HTMLCanvasElement {
  const x = Math.round(rect.x)
  const y = Math.round(rect.y)
  const w = Math.max(1, Math.round(rect.w))
  const h = Math.max(1, Math.round(rect.h))
  const canvas = canvasOf(w, h)
  const ctx = contextOf(canvas)

  if (shape === 'circle') {
    ctx.beginPath()
    ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2)
    ctx.clip()
  }
  ctx.drawImage(image, x, y, w, h, 0, 0, w, h)
  return canvas
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('encode-failed'))),
      type,
      quality
    )
  })
}

export interface Encoded {
  readonly blob: Blob
  readonly ext: EncodeExt
}

export type EncodeExt = 'png' | 'jpg' | 'webp'

const MIME: Record<EncodeExt, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp'
}

/** JPEG 没有透明通道：先压到白底上，圆形的透明角才不会变成黑块。 */
function flatten(canvas: HTMLCanvasElement): HTMLCanvasElement {
  const flat = canvasOf(canvas.width, canvas.height)
  const ctx = contextOf(flat)
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, flat.width, flat.height)
  ctx.drawImage(canvas, 0, 0)
  return flat
}

function resize(canvas: HTMLCanvasElement, scale: number): HTMLCanvasElement {
  const next = canvasOf(canvas.width * scale, canvas.height * scale)
  const ctx = contextOf(next)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(canvas, 0, 0, next.width, next.height)
  return next
}

/** 分辨率阶梯：先保清晰度，压不下来才降一档尺寸。 */
const LADDER = [1, 0.82, 0.66, 0.52, 0.4]
const QUALITY = { steps: 5 }

/**
 * 压到目标体积以内，策略是「先掉质量、后掉分辨率」。
 *
 * 每一档尺寸上对质量二分：取能达标的最大质量；这一档最低质量都还超标，
 * 才降到下一档重来。limit 为 0 表示不压缩，直接出 PNG。
 */
export async function encode(canvas: HTMLCanvasElement, limit: number): Promise<Encoded> {
  if (limit <= 0) return { blob: await toBlob(canvas, 'image/png'), ext: 'png' }
  return encodeAs(canvas, { format: 'jpg', limit })
}

export interface EncodePlan {
  /** 目标格式；png 不带质量参数，只能靠降分辨率压体积。 */
  readonly format: EncodeExt
  /** 有损格式的质量上限，0.3–1。 */
  readonly quality?: number
  /** 目标字节数；缺省或 0 表示不压体积。 */
  readonly limit?: number
  /** 0–1 的进度回调：内容多时配合 nextFrame 才看得见。 */
  readonly onProgress?: (value: number) => void
}

/** 让出一帧，进度条才有机会画出来；页面在后台时退回计时器。 */
export function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof document !== 'undefined' && !document.hidden) {
      requestAnimationFrame(() => resolve())
      return
    }
    setTimeout(resolve, 0)
  })
}

/**
 * 按指定格式编码，可选压到目标体积以内。
 *
 * PNG 没有质量旋钮，只能逐档降分辨率；JPG / WEBP 沿用裁剪那套「先掉质量、
 * 后掉分辨率」的二分，只是把质量上限换成用户选的那一档。
 */
export async function encodeAs(canvas: HTMLCanvasElement, plan: EncodePlan): Promise<Encoded> {
  const format = plan.format
  const limit = plan.limit ?? 0
  const ceiling = Math.min(1, Math.max(0.3, plan.quality ?? 0.9))
  const report = plan.onProgress ?? (() => {})

  if (!limit) {
    report(0)
    const blob = await toBlob(canvas, MIME[format], format === 'png' ? undefined : ceiling)
    report(1)
    return { blob, ext: format }
  }

  if (format === 'png') {
    let fallback: Blob | null = null
    for (const [index, scale] of LADDER.entries()) {
      const target = scale === 1 ? canvas : resize(canvas, scale)
      fallback = await toBlob(target, MIME.png)
      report((index + 1) / LADDER.length)
      await nextFrame()
      if (fallback.size <= limit) return { blob: fallback, ext: 'png' }
    }
    return { blob: fallback ?? (await toBlob(canvas, MIME.png)), ext: 'png' }
  }

  const flat = flatten(canvas)
  const rounds = LADDER.length * QUALITY.steps
  let done = 0
  let fallback: Blob | null = null
  report(0)

  for (const scale of LADDER) {
    const target = scale === 1 ? flat : resize(flat, scale)
    let low = 0.35
    let high = ceiling
    let hit: Blob | null = null

    for (let step = 0; step < QUALITY.steps; step += 1) {
      const quality = (low + high) / 2
      const blob = await toBlob(target, MIME[format], quality)
      fallback = blob
      done += 1
      report(done / rounds)
      await nextFrame()

      if (blob.size <= limit) {
        hit = blob
        low = quality
      } else {
        high = quality
      }
    }

    if (hit) return { blob: hit, ext: format }
  }

  return { blob: fallback ?? (await toBlob(flat, MIME[format], 0.35)), ext: format }
}


/** 历史列表用的缩略图：长边不超过 size，直接编码成 dataURL，列表里不必再解码。 */
export function thumbnail(image: HTMLImageElement, size: number): string {
  const scale = Math.min(1, size / Math.max(image.naturalWidth, image.naturalHeight))
  const canvas = canvasOf(image.naturalWidth * scale, image.naturalHeight * scale)
  contextOf(canvas).drawImage(image, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.7)
}

/** 已上传图像的方形缩略图：居中取正方形，列表里按 1:1 铺满不露白边。 */
export function squareThumb(image: HTMLImageElement, size: number): string {
  const side = Math.min(image.naturalWidth, image.naturalHeight)
  const canvas = canvasOf(size, size)
  contextOf(canvas).drawImage(
    image,
    (image.naturalWidth - side) / 2,
    (image.naturalHeight - side) / 2,
    side,
    side,
    0,
    0,
    size,
    size
  )
  return canvas.toDataURL('image/jpeg', 0.72)
}

/** 历史条目上的日期：yy-mm-dd，一行里放得下。 */
export function shortDate(at: number): string {
  const date = new Date(at)
  const pad = (value: number): string => String(value).padStart(2, '0')
  return `${String(date.getFullYear()).slice(-2)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}
