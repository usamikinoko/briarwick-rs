import { createSignal } from 'solid-js'
import { setModuleCleanup } from '$lib/stores/modules.svelte'
import { convertSession } from './convert-session.svelte'
import { cropSession } from './crop-session.svelte'
import { historyStore } from './history-store.svelte'
import { stitchSession } from './stitch-session.svelte'
import type { ImagingToolId } from './tools'
import { upscaleSession } from './upscale-session.svelte'

const [tool, setTool] = createSignal<ImagingToolId>('crop')

export const imagingView = {
  get tool(): ImagingToolId {
    return tool()
  },
  set tool(value: ImagingToolId) {
    setTool(value)
  }
}

function disposeImaging(): void {
  cropSession.clear()
  cropSession.busy = false
  stitchSession.clear()
  stitchSession.busy = false
  convertSession.clear()
  convertSession.busy = false
  convertSession.progress = 0
  upscaleSession.clear()
  upscaleSession.busy = false
  upscaleSession.progress = 0
  historyStore.reset()
  imagingView.tool = 'crop'
}

setModuleCleanup('imaging', disposeImaging)
