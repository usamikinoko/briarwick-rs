const pad = (value: number): string => String(value).padStart(2, '0')

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** 列表里的时间：先给相对量级，超过一周才落到具体日期。 */
export function formatRelative(at: number, now = Date.now()): string {
  const diff = Math.max(now - at, 0)
  if (diff < MINUTE) return '刚刚'
  if (diff < HOUR) return `${Math.floor(diff / MINUTE)} 分钟前`
  if (diff < DAY) return `${Math.floor(diff / HOUR)} 小时前`
  if (diff < 7 * DAY) return `${Math.floor(diff / DAY)} 天前`

  const date = new Date(at)
  return `${date.getFullYear()}/${pad(date.getMonth() + 1)}/${pad(date.getDate())}`
}

/** 编辑器底部的完整时间：到分钟即可，秒没有意义。 */
export function formatDateTime(at: number): string {
  const date = new Date(at)
  return `${date.getFullYear()}/${pad(date.getMonth() + 1)}/${pad(date.getDate())} ${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`
}
