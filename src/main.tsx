import { render } from 'solid-js/web'
import App from './App'
import { prefetchPage } from '$lib/routes/PageHost'
import { bindAppConfig } from '$lib/stores/app-config.svelte'
import { route } from '$lib/stores/route.svelte'
import { theme } from '$lib/stores/theme.svelte'
import { hydrateUsage } from '$lib/stores/usage.svelte'
import './styles/app.css'
import './styles/chrome.scss'
import './styles/editor.scss'
import './styles/markdown/base.scss'
import './styles/markdown/palette.scss'
import './styles/markdown/default/markdown-light.scss'
import './styles/markdown/default/markdown-dark.scss'
import './styles/code-theme.scss'
import './styles/notes-ui.scss'
import './styles/dashboard.scss'

const target = document.getElementById('app')
const bootStarted = performance.now()
const SPLASH_MIN_MS = 1000
const SPLASH_FADE_FALLBACK_MS = 700

if (!target) {
  throw new Error('缺少挂载节点 #app，无法继续渲染')
}

let splashCurrent = 14
let splashTarget = 14
let splashFrame = 0

function paintSplash(value: number): void {
  const bar = document.getElementById('boot-splash-bar')
  const track = document.getElementById('boot-splash-track')
  if (bar) bar.style.width = `${value.toFixed(2)}%`
  if (track) track.setAttribute('aria-valuenow', String(Math.round(value)))
}

function splashTick(): void {
  const distance = splashTarget - splashCurrent
  if (Math.abs(distance) < 0.08) {
    splashCurrent = splashTarget
    paintSplash(splashCurrent)
    splashFrame = 0
    return
  }
  splashCurrent += distance * 0.18
  paintSplash(splashCurrent)
  splashFrame = requestAnimationFrame(splashTick)
}

function splashProgress(value: number): void {
  splashTarget = Math.max(splashTarget, value)
  if (!splashFrame) splashFrame = requestAnimationFrame(splashTick)
}

function dismissSplash(): void {
  const splash = document.getElementById('boot-splash')
  if (!splash) return
  splashProgress(100)
  const elapsed = performance.now() - bootStarted
  const delay = Math.max(240, SPLASH_MIN_MS - elapsed)
  window.setTimeout(() => {
    let removed = false
    const remove = (): void => {
      if (removed) return
      removed = true
      splash.remove()
    }
    splash.addEventListener('transitionend', remove, { once: true })
    requestAnimationFrame(() => splash.classList.add('is-leaving'))
    window.setTimeout(remove, SPLASH_FADE_FALLBACK_MS)
  }, delay)
}

async function boot(): Promise<void> {
  paintSplash(splashCurrent)
  splashProgress(34)
  const usageReady = hydrateUsage()
  const configReady = bindAppConfig()
  await Promise.all([usageReady, configReady])
  splashProgress(68)
  theme.apply()
  route.restore()
  prefetchPage(route.active)
  splashProgress(88)
  render(() => <App />, target as HTMLElement)
  requestAnimationFrame(() => dismissSplash())
}

void boot()
