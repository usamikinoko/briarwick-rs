/**
 * 取色器需要的几组换算。
 *
 * 存储格式仍是 `H S% L%`（主题令牌就用这个），而色盘按 HSV 走：HSV 的
 * 二维方块「横轴饱和度、纵轴明度」与 CSS 的两层渐变严格对应，拖到哪里就是
 * 哪个颜色；HSL 的等价方块做不到这一点。
 */
export interface Hsv {
  readonly h: number
  readonly s: number
  readonly v: number
}

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max)

function normalizeHue(hue: number): number {
  return ((hue % 360) + 360) % 360
}

function hsvToRgb(hsv: Hsv): { r: number; g: number; b: number } {
  const h = normalizeHue(hsv.h) / 60
  const s = clamp(hsv.s, 0, 1)
  const v = clamp(hsv.v, 0, 1)
  const c = v * s
  const x = c * (1 - Math.abs((h % 2) - 1))
  const m = v - c

  const [r, g, b] =
    h < 1 ? [c, x, 0] : h < 2 ? [x, c, 0] : h < 3 ? [0, c, x] : h < 4 ? [0, x, c] : h < 5 ? [x, 0, c] : [c, 0, x]

  return { r: r + m, g: g + m, b: b + m }
}

const hexPart = (value: number): string =>
  Math.round(clamp(value, 0, 1) * 255)
    .toString(16)
    .padStart(2, '0')

export function hsvToHex(hsv: Hsv): string {
  const { r, g, b } = hsvToRgb(hsv)
  return `#${hexPart(r)}${hexPart(g)}${hexPart(b)}`.toUpperCase()
}

/** HSV → 主题色令牌的 `H S% L%`；百分比取整，超出范围的脏值夹回边界。 */
export function hsvToHsl(hsv: Hsv): string {
  const v = clamp(hsv.v, 0, 1)
  const s = clamp(hsv.s, 0, 1)
  const l = v * (1 - s / 2)
  const saturation = l === 0 || l === 1 ? 0 : (v - l) / Math.min(l, 1 - l)
  return `${Math.round(normalizeHue(hsv.h))} ${Math.round(clamp(saturation, 0, 1) * 100)}% ${Math.round(clamp(l, 0, 1) * 100)}%`
}

/** `H S% L%` → HSV；非法的主题色回落到默认蓝。 */
export function hslToHsv(value: string): Hsv {
  const match = /^(\d{1,3})\s+(\d{1,3})%\s+(\d{1,3})%$/.exec(value.trim())
  if (!match) return { h: 232, s: 0.72, v: 1 }

  const h = normalizeHue(Number(match[1]))
  const s = clamp(Number(match[2]), 0, 100) / 100
  const l = clamp(Number(match[3]), 0, 100) / 100
  const v = l + s * Math.min(l, 1 - l)
  const saturation = v === 0 ? 0 : 2 * (1 - l / v)

  return { h, s: clamp(saturation, 0, 1), v: clamp(v, 0, 1) }
}

/** `#RGB` / `#RRGGBB`（可省略井号）→ HSV；认不出返回 null。 */
export function hexToHsv(value: string): Hsv | null {
  const text = value.trim().replace(/^#/, '')
  const full = text.length === 3 ? text.replace(/./g, (char) => char + char) : text
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null

  const r = Number.parseInt(full.slice(0, 2), 16) / 255
  const g = Number.parseInt(full.slice(2, 4), 16) / 255
  const b = Number.parseInt(full.slice(4, 6), 16) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const delta = max - min

  let h = 0
  if (delta > 0) {
    if (max === r) h = 60 * (((g - b) / delta) % 6)
    else if (max === g) h = 60 * ((b - r) / delta + 2)
    else h = 60 * ((r - g) / delta + 4)
  }

  return { h: normalizeHue(h), s: max === 0 ? 0 : delta / max, v: max }
}
