/** 卡片间距，网格与瀑布流共用，尺寸档位换算也基于它。 */
export const CARD_GAP = 12

/** 再密的档位也不把卡片压到这个宽度以下：窗口变窄时优先减列，而不是挤成一条缝。 */
const MIN_CARD_WIDTH = 84

/** 目标列数在当前宽度下放不满时，退到放得下的列数。 */
export function columnsFor(width: number, target: number): number {
  if (width <= 0) return target
  const fit = Math.floor((width + CARD_GAP) / (MIN_CARD_WIDTH + CARD_GAP))
  return Math.max(1, Math.min(target, fit))
}
