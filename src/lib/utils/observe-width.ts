/**
 * 观察元素宽度。
 *
 * 两处防护缺一不可：变化不足半像素直接忽略，避免来回取整把回调推成死循环；
 * 取值放进下一帧，让回调不落在 ResizeObserver 的通知窗口里 —— 否则改样式引
 * 起的再次测量会和本次通知撞在同一帧，报「loop completed with undelivered
 * notifications」。
 */
export function observeWidth(element: HTMLElement, apply: (width: number) => void): () => void {
  let last = element.clientWidth
  let frame = 0

  apply(last)

  const observer = new ResizeObserver((entries) => {
    const next = entries[0]?.contentRect.width ?? 0
    if (Math.abs(next - last) < 0.5) return
    last = next
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => apply(next))
  })

  observer.observe(element)
  return () => {
    cancelAnimationFrame(frame)
    observer.disconnect()
  }
}
