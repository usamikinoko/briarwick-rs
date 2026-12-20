import { canvasOf, contextOf, nextFrame, wholeCanvas } from './image-canvas'

/**
 * 放大与细节增强。
 *
 * 浏览器没有超分模型，这里走的是业界最常见的无模型做法：先按 2 的幂逐级
 * 双三次放大（每级只放大一倍，细节比一步到位更稳），再做一遍轻度 USM 锐化。
 * 逐级放大与逐块锐化都带进度回调，长任务才看得见进度。
 */

export const UPSCALE_FACTORS = [2, 4] as const
export type UpscaleFactor = (typeof UPSCALE_FACTORS)[number]

/** 单边与总像素上限：再大下去画布本身与 ImageData 都撑不住。 */
export const MAX_EDGE = 8192
export const MAX_PIXELS = 16_000_000

export type UpscalePlan =
  | { readonly ok: true; readonly width: number; readonly height: number }
  | { readonly ok: false; readonly reason: 'edge' | 'pixels' }

export function planUpscale(width: number, height: number, factor: number): UpscalePlan {
  const targetWidth = Math.max(1, Math.round(width * factor))
  const targetHeight = Math.max(1, Math.round(height * factor))

  if (targetWidth > MAX_EDGE || targetHeight > MAX_EDGE) return { ok: false, reason: 'edge' }
  if (targetWidth * targetHeight > MAX_PIXELS) return { ok: false, reason: 'pixels' }
  return { ok: true, width: targetWidth, height: targetHeight }
}

function resample(source: HTMLCanvasElement, width: number, height: number): HTMLCanvasElement {
  const next = canvasOf(width, height)
  const ctx = contextOf(next)
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(source, 0, 0, width, height)
  return next
}

/** USM 的强度：只提一点边缘，拉太狠会出白边。 */
const SHARPEN = 0.4
/** 逐块处理的行数：块越小进度越平滑，块太碎则每帧的调度开销上来了。 */
const CHUNK_ROWS = 96

/**
 * 3×3 反锐化掩模，按行分块，每块之间让出一帧。
 *
 * 边框像素取最近的有效邻居，避免图像四周出现一圈暗边。
 */
async function sharpenInPlace(canvas: HTMLCanvasElement, onProgress: (value: number) => void): Promise<void> {
  const ctx = contextOf(canvas)
  const width = canvas.width
  const height = canvas.height
  const source = ctx.getImageData(0, 0, width, height)
  const output = ctx.createImageData(width, height)
  const src = source.data
  const dst = output.data

  for (let y0 = 0; y0 < height; y0 += CHUNK_ROWS) {
    const y1 = Math.min(height, y0 + CHUNK_ROWS)

    for (let y = y0; y < y1; y += 1) {
      const up = y > 0 ? y - 1 : 0
      const down = y < height - 1 ? y + 1 : height - 1

      for (let x = 0; x < width; x += 1) {
        const left = x > 0 ? x - 1 : 0
        const right = x < width - 1 ? x + 1 : width - 1
        const index = (y * width + x) * 4

        for (let channel = 0; channel < 3; channel += 1) {
          const center = src[index + channel]
          const around =
            src[(up * width + x) * 4 + channel] +
            src[(down * width + x) * 4 + channel] +
            src[(y * width + left) * 4 + channel] +
            src[(y * width + right) * 4 + channel]

          const value = center + (center * 4 - around) * SHARPEN
          dst[index + channel] = value < 0 ? 0 : value > 255 ? 255 : value
        }

        dst[index + 3] = src[index + 3]
      }
    }

    onProgress(y1 / height)
    await nextFrame()
  }

  ctx.putImageData(output, 0, 0)
}

/** 放大到指定尺寸并锐化；onProgress 给出 0–1 的推进。 */
export async function upscaleCanvas(
  image: HTMLImageElement,
  width: number,
  height: number,
  factor: number,
  onProgress: (value: number) => void
): Promise<HTMLCanvasElement> {
  const rounds = Math.max(1, Math.round(Math.log2(factor)))
  let current = wholeCanvas(image)

  for (let round = 1; round <= rounds; round += 1) {
    const last = round === rounds
    current = resample(
      current,
      last ? width : Math.round(current.width * 2),
      last ? height : Math.round(current.height * 2)
    )
    onProgress((round / rounds) * 0.55)
    await nextFrame()
  }

  await sharpenInPlace(current, (value) => onProgress(0.55 + value * 0.45))
  onProgress(1)
  return current
}
