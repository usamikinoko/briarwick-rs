import { render } from 'solid-js/web'
import App from './App'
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
const SPLASH_MIN_MS = 480

if (!target) {
  throw new Error('缺少挂载节点 #app，无法继续渲染')
}

function splashProgress(value: number): void {
  const bar = document.getElementById('boot-splash-bar')
  const track = document.getElementById('boot-splash-track')
  if (bar) bar.style.width = `${value}%`
  if (track) track.setAttribute('aria-valuenow', String(value))
}

function dismissSplash(): void {
  const splash = document.getElementById('boot-splash')
  if (!splash) return
  splashProgress(100)
  const elapsed = performance.now() - bootStarted
  const delay = Math.max(140, SPLASH_MIN_MS - elapsed)
  window.setTimeout(() => {
    let removed = false
    const remove = (): void => {
      if (removed) return
      removed = true
      splash.remove()
    }
    splash.addEventListener('transitionend', remove, { once: true })
    requestAnimationFrame(() => splash.classList.add('is-leaving'))
    window.setTimeout(remove, 600)
  }, delay)
}

async function boot(): Promise<void> {
  splashProgress(34)
  await hydrateUsage()
  splashProgress(58)
  theme.apply()
  route.restore()
  await bindAppConfig()
  splashProgress(84)
  render(() => <App />, target as HTMLElement)
  requestAnimationFrame(() => dismissSplash())
}

void boot()
