import { render } from 'solid-js/web'
import App from './App'
import { bindAppConfig } from '$lib/stores/app-config.svelte'
import { syncModulePower } from '$lib/stores/modules.svelte'
import { route } from '$lib/stores/route.svelte'
import { sidebar } from '$lib/stores/sidebar.svelte'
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

if (!target) {
  throw new Error('缺少挂载节点 #app，无法启动渲染层')
}

async function boot(): Promise<void> {
  await hydrateUsage()
  theme.apply()
  route.restore()
  sidebar.restore()
  await bindAppConfig()
  await syncModulePower()
  render(() => <App />, target as HTMLElement)
}

void boot()
