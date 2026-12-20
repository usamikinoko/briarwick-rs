import { canvasOf, contextOf } from './image-canvas'
import type { StitchPlan } from './stitch-layout'

/**
 * 把拼接结果画出来：预览与导出一致，只是整体缩放系数不同。
 *
 * 每块的两条边各自取整，相邻两块共享同一条整数边——各自 round 宽高的话，
 * 拼缝会露出半像素底色，看起来像一条细线。
 */
export function drawStitch(
  ctx: CanvasRenderingContext2D,
  images: readonly HTMLImageElement[],
  plan: StitchPlan,
  scale = 1,
  ox = 0,
  oy = 0
): void {
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'

  plan.cells.forEach((cell, index) => {
    const image = images[index]
    if (!image) return

    const x = ox + Math.round(cell.x * scale)
    const y = oy + Math.round(cell.y * scale)
    const w = Math.max(1, ox + Math.round((cell.x + cell.w) * scale) - x)
    const h = Math.max(1, oy + Math.round((cell.y + cell.h) * scale) - y)

    if (cell.crop) {
      const { crop } = cell
      ctx.drawImage(image, crop.x, crop.y, crop.w, crop.h, x, y, w, h)
      return
    }
    ctx.drawImage(image, x, y, w, h)
  })
}

/** 导出用的整张画布：按计划的实际像素铺料，压缩交给 encode 那一套。 */
export function composeStitch(
  images: readonly HTMLImageElement[],
  plan: StitchPlan,
  background: string | null
): HTMLCanvasElement {
  const canvas = canvasOf(plan.width, plan.height)
  const ctx = contextOf(canvas)

  if (background) {
    ctx.fillStyle = background
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }
  drawStitch(ctx, images, plan)
  return canvas
}
