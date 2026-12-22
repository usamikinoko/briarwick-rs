import type { ThemeMode } from '@ipc/contract'
import { preference, rememberUsage } from './usage.svelte'

function parseHsl(value: string): { h: number; s: number; l: number } {
  const match = /^(\d{1,3})\s+(\d{1,3})%\s+(\d{1,3})%$/.exec(value.trim())
  if (!match) return { h: 232, s: 72, l: 52 }
  return { h: Number(match[1]), s: Number(match[2]), l: Number(match[3]) }
}

function hslToRgb(h: number, s: number, l: number): string {
  const saturation = Math.min(Math.max(s, 0), 100) / 100
  const lightness = Math.min(Math.max(l, 0), 100) / 100
  const c = (1 - Math.abs(2 * lightness - 1)) * saturation
  const x = c * (1 - Math.abs(((h % 360) / 60) % 2 - 1))
  const m = lightness - c / 2
  const sector = (h % 360 + 360) % 360 / 60
  const [r, g, b] =
    sector < 1
      ? [c, x, 0]
      : sector < 2
        ? [x, c, 0]
        : sector < 3
          ? [0, c, x]
          : sector < 4
            ? [0, x, c]
            : sector < 5
              ? [x, 0, c]
              : [c, 0, x]
  return [r, g, b].map((part) => Math.round((part + m) * 255)).join(' ')
}

function applyPrimary(root: HTMLElement, mode: ThemeMode, value: string): void {
  const { h, s, l } = parseHsl(value)
  if (mode === 'dark') {
    const light = Math.min(Math.max(l + 24, 62), 72)
    root.style.setProperty('--primary', hslToRgb(h, s, light))
    root.style.setProperty('--primary-foreground', hslToRgb(h, Math.min(s, 45), 14))
    root.style.setProperty('--ring', hslToRgb(h, s, light))
  } else {
    root.style.setProperty('--primary', hslToRgb(h, s, l))
    root.style.setProperty('--primary-foreground', '255 255 255')
    root.style.setProperty('--ring', hslToRgb(h, s, l))
  }
}

function paint(): void {
  const root = document.documentElement
  root.dataset.theme = preference.theme
  root.classList.toggle('dark', preference.theme === 'dark')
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
