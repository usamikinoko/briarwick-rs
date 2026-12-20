import type { LogLevel } from '@ipc/contract'

/** 四个等级在界面上的呈现：徽标文字、徽标配色、正文配色。 */
interface LevelTone {
  readonly label: string
  readonly badge: string
  readonly text: string
}

export const LOG_LEVELS: readonly LogLevel[] = ['debug', 'info', 'warn', 'error']

export const LEVEL_TONES: Record<LogLevel, LevelTone> = {
  debug: {
    label: 'DEBUG',
    badge: 'bg-muted text-muted-foreground',
    text: 'text-muted-foreground'
  },
  info: {
    label: 'INFO',
    badge: 'bg-info/10 text-info',
    text: 'text-foreground/85'
  },
  warn: {
    label: 'WARN',
    badge: 'bg-warn/10 text-warn',
    text: 'text-warn'
  },
  error: {
    label: 'ERROR',
    badge: 'bg-destructive/10 text-destructive',
    text: 'text-destructive'
  }
}
