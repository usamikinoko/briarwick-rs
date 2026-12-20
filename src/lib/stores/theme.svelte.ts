import type { ThemeMode } from '@ipc/contract'
import { preference, rememberUsage } from './usage.svelte'

function parseHsl(value: string): { h: number; s: number; l: number } {
  const match = /^(\d{1,3})\s+(\d{1,3})%\s+(\d{1,3})%$/.exec(value.trim())
  if (!match) return { h: 232, s: 72, l: 52 }
  return { h: Number(match[1]), s: Number(match[2]), l: Number(match[3]) }
}

function applyPrimary(root: HTMLElement, mode: ThemeMode, value: string): void {
  const { h, s, l } = parseHsl(value)
  if (mode === 'dark') {
    const light = Math.min(Math.max(l + 24, 62), 72)
    root.style.setProperty('--primary', `${h} ${s}% ${light}%`)
    root.style.setProperty('--primary-foreground', `${h} ${Math.min(s, 45)}% 14%`)
    root.style.setProperty('--ring', `${h} ${s}% ${light}%`)
  } else {
    root.style.setProperty('--primary', `${h} ${s}% ${l}%`)
    root.style.setProperty('--primary-foreground', '0 0% 100%')
    root.style.setProperty('--ring', `${h} ${s}% ${l}%`)
  }
}

function paint(): void {
  const root = document.documentElement
  root.dataset.theme = preference.theme
  root.dataset.mdTheme = preference.markdownTheme
  try {
    localStorage.setItem('briarwick-theme', preference.theme)
  } catch {
    void 0
  }
  applyPrimary(root, preference.theme, preference.primaryColor)
}

export const theme = {
  get mode(): ThemeMode {
    return preference.theme
  },
  set mode(next: ThemeMode) {
    rememberUsage({ theme: next })
    paint()
  },
  toggle(): void {
    theme.mode = theme.mode === 'dark' ? 'light' : 'dark'
  },
  get primary(): string {
    return preference.primaryColor
  },
  set primary(next: string) {
    rememberUsage({ primaryColor: next })
    paint()
  },
  get markdown(): string {
    return preference.markdownTheme
  },
  set markdown(next: string) {
    rememberUsage({ markdownTheme: next })
    paint()
  },
  apply(): void {
    paint()
  }
}
