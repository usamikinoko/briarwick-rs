import type { DailyDelta } from '@ipc/contract'

/** 热力图的一列是一周：周一到周日，缺的日子用 null 占位，不留空洞。 */
export interface HeatColumn {
  readonly cells: readonly (DailyDelta | null)[]
}

/** 月份标签只在换月的那一列出现；index 是列序号。 */
export interface HeatMonth {
  readonly index: number
  readonly label: string
}

export interface HeatGrid {
  readonly columns: readonly HeatColumn[]
  readonly months: readonly HeatMonth[]
  readonly levels: readonly [number, number, number]
}

const MONTH_LABELS = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月']

/** 行序是周一到周日：中间那几天才标字，与 GitHub 的稀疏标注一致。 */
export const WEEKDAYS = ['一', '', '三', '', '五', '', '']

/** 月份标签之间至少空两列，否则两个短月会挤成一团。 */
const MONTH_GAP = 3

function dateOf(key: string): Date {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, month - 1, day, 12)
}

function mondayIndex(key: string): number {
  return (dateOf(key).getDay() + 6) % 7
}

function thresholdsOf(values: readonly number[]): [number, number, number] {
  const magnitudes = values.map((value) => Math.abs(value)).filter((value) => value > 0)
  if (magnitudes.length === 0) return [1, 2, 3]

  magnitudes.sort((left, right) => left - right)
  const max = magnitudes[magnitudes.length - 1]
  const distinct = new Set(magnitudes).size
  const at = (ratio: number): number =>
    magnitudes[Math.min(magnitudes.length - 1, Math.floor((magnitudes.length - 1) * ratio))]

  // 数值太集中时四分位会退化成同一档，改成按最大值均分，四档才看得出层次
  const [t1, t2, t3]: [number, number, number] =
    distinct <= 3
      ? [
          Math.max(1, Math.round(max * 0.25)),
          Math.max(1, Math.round(max * 0.5)),
          Math.max(1, Math.round(max * 0.75))
        ]
      : [Math.max(1, at(0.25)), Math.max(1, at(0.5)), Math.max(1, at(0.75))]

  return [t1, Math.max(t2, t1 + 1), Math.max(t3, Math.max(t2, t1 + 1) + 1)]
}

/** 0 表示没有变化，1–4 是深浅档位；正负两侧共用一套阈值。 */
export function levelOf(net: number, thresholds: readonly number[]): number {
  const value = Math.abs(net)
  if (value <= 0) return 0
  if (value <= thresholds[0]) return 1
  if (value <= thresholds[1]) return 2
  if (value <= thresholds[2]) return 3
  return 4
}

/** 月份标签落在「该月第一天所在的那一列」：第一列与月初同列的情况都要标上，否则看不出窗口跨了年。 */
function monthLabels(columns: readonly HeatColumn[]): HeatMonth[] {
  const labels: HeatMonth[] = []
  let labelled = -1
  let seen = -1

  columns.forEach((column, index) => {
    const days = column.cells.filter((cell): cell is DailyDelta => cell !== null)
    if (days.length === 0) return

    let boundary = index === 0 ? dateOf(days[0].date).getMonth() : -1
    for (const day of days) {
      const month = dateOf(day.date).getMonth()
      if (seen !== -1 && month !== seen && boundary < 0) boundary = month
      seen = month
    }

    if (boundary < 0) return
    if (index !== 0 && index - labelled < MONTH_GAP) return
    labelled = index
    labels.push({ index, label: MONTH_LABELS[boundary] })
  })

  return labels
}

/** 把按天序列铺成周列，顺便算出净变化的档位阈值。 */
export function buildGrid(days: readonly DailyDelta[]): HeatGrid {
  const leading = days.length > 0 ? mondayIndex(days[0].date) : 0
  const cells: (DailyDelta | null)[] = [
    ...Array.from({ length: leading }, () => null as DailyDelta | null),
    ...days
  ]
  while (cells.length % 7 !== 0) cells.push(null)

  const columns: HeatColumn[] = []
  for (let index = 0; index < cells.length; index += 7) {
    columns.push({ cells: cells.slice(index, index + 7) })
  }

  return {
    columns,
    months: monthLabels(columns),
    levels: thresholdsOf(days.map((day) => day.net))
  }
}

/** 三位一撇的计数；负号在这里不使用，方向由颜色与 formatSigned 表达。 */
export function formatCount(value: number): string {
  return Math.round(Math.abs(value)).toLocaleString('en-US')
}

/** 带符号的差值，用于卡片脚注与柱状图数字。 */
export function formatSigned(value: number): string {
  const rounded = Math.round(value)
  if (rounded === 0) return '0'
  return `${rounded > 0 ? '+' : '−'}${formatCount(rounded)}`
}

/** 短日期：柱子行宽有限，`12-05` 比完整日期更好对齐。 */
export function shortDate(key: string): string {
  return key.slice(5).replace('-', '/')
}

/** 本地今天，用来给热力图当前的格子描一圈边。 */
export function todayKey(): string {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

/** 序列里最长的一段连续净增，用作卡片的参照值。 */
export function longestStreak(days: readonly DailyDelta[]): number {
  let best = 0
  let current = 0
  for (const day of days) {
    if (day.net > 0) {
      current += 1
      best = Math.max(best, current)
    } else {
      current = 0
    }
  }
  return best
}

