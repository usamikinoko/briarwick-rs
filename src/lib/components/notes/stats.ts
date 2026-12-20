/** 编辑区卡片的计数：三位一撇，读起来不费劲。 */
export function groupDigits(value: number): string {
  return Math.max(0, Math.round(value)).toLocaleString('en-US')
}

/** 一位小数，末位的 .0 去掉：1.0K 读起来不如 1K 干脆。 */
function trimmed(value: number): string {
  return value.toFixed(1).replace(/\.0$/, '')
}

/** 文件树右端的计数：一千以内原样，过千按 K / M 折一位小数，窄栏里放得下。 */
export function formatWords(value: number): string {
  const count = Math.max(0, Math.round(value))
  if (count < 1000) return String(count)
  if (count < 1_000_000) return `${trimmed(count / 1000)}K`
  return `${trimmed(count / 1_000_000)}M`
}
