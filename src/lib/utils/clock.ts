const pad = (value: number, width = 2): string => String(value).padStart(width, '0')

/** 日志行首的时钟：只到毫秒，日期由文件名承担，行内不再重复。 */
export function formatClock(at: number): string {
  const date = new Date(at)
  const clock = `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  return `${clock}.${pad(date.getMilliseconds(), 3)}`
}

/** 面板里报时间用：到分钟，前面带月日，一格里放得下。 */
export function formatStamp(at: number): string {
  const date = new Date(at)
  return `${date.getMonth() + 1}/${date.getDate()} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}
