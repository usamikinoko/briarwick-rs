import type { LogEntry } from '@ipc/contract'
import { formatClock } from '$lib/utils/clock'
import { LEVEL_TONES } from './level-tone'

/** 一行的纯文本形态：与界面所见同序，时间、等级、模块、正文依次排开。 */
export function lineText(entry: LogEntry): string {
  return `${formatClock(entry.at)} ${LEVEL_TONES[entry.level].label} ${entry.scope} ${entry.message}`
}

/** 多行按时间顺序拼起来，行间不加空行，贴到别处仍然是日志本来的样子。 */
export function linesText(entries: readonly LogEntry[]): string {
  return entries.map(lineText).join('\n')
}
