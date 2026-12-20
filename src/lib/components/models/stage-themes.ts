export type StageTheme = 'dark' | 'light'

export interface StageThemeItem {
  readonly id: StageTheme
  readonly label: string
  readonly background: string
  readonly capture: string
  readonly gridMinor: string
  readonly gridMajor: string
  readonly ground: string
  readonly vars: Readonly<Record<string, string>>
}

const DARK: StageThemeItem = {
  id: 'dark',
  label: '深色',
  background: 'radial-gradient(110% 80% at 50% 8%, #1d2530 0%, #141a22 42%, #0b0e12 100%)',
  capture: '#0d1015',
  gridMinor: '#27333f',
  gridMajor: '#3f4e60',
  ground: '#1a212b',
  vars: {
    '--stage-panel': 'rgba(11, 14, 19, 0.85)',
    '--stage-border': 'rgba(255, 255, 255, 0.1)',
    '--stage-label': '#5c6b7d',
    '--stage-value': '#c6d2e2',
    '--stage-title': '#e6ecf5',
    '--stage-detail': '#8b98a9',
    '--stage-shade': 'linear-gradient(180deg, rgba(0, 0, 0, 0.35), transparent)'
  }
}

const LIGHT: StageThemeItem = {
  id: 'light',
  label: '浅色',
  background: 'radial-gradient(110% 80% at 50% 8%, #f6f4ef 0%, #eae7e0 42%, #d8d5cc 100%)',
  capture: '#e9e6df',
  gridMinor: '#b6b1a6',
  gridMajor: '#8c877c',
  ground: '#cfcbc2',
  vars: {
    '--stage-panel': 'rgba(250, 249, 246, 0.88)',
    '--stage-border': 'rgba(48, 44, 36, 0.14)',
    '--stage-label': '#777268',
    '--stage-value': '#33302a',
    '--stage-title': '#26231d',
    '--stage-detail': '#6b675d',
    '--stage-shade': 'linear-gradient(180deg, rgba(64, 56, 40, 0.1), transparent)'
  }
}

export const STAGE_THEMES: readonly StageThemeItem[] = [DARK, LIGHT]

export function stageTheme(theme: StageTheme): StageThemeItem {
  return theme === 'light' ? LIGHT : DARK
}

export function nextStageTheme(theme: StageTheme): StageTheme {
  return theme === 'dark' ? 'light' : 'dark'
}

export function stageStyle(theme: StageTheme): string {
  const item = stageTheme(theme)
  const vars = Object.entries(item.vars)
    .map(([key, value]) => `${key}: ${value}`)
    .join('; ')
  return `background: ${item.background}; ${vars}`
}
