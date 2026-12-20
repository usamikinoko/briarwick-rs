import type { NoteScope } from '@ipc/contract'
import { Copy } from 'lucide-solid'
import { bridge } from '$lib/bridge'
import { contextMenu } from '$lib/stores/context-menu.svelte'
import { pushMessage } from '$lib/stores/message.svelte'

/** 内联与对象地址只在页面里有效；其余来源统一交给主进程取字节。 */
const INLINE = /^(?:data:|blob:)/i
const REMOTE = /^https?:/i

/**
 * 正文里渲染出来的图：右键就能把这张图本身复制到系统剪贴板。
 *
 * 取的是原图而不是屏幕上那张缩略图。本地附件由主进程按目录校验后读盘，
 * 远程地址由主进程直接发起请求——取字节这一步不放在渲染层，就不会撞上
 * 自定义协议的跨源限制，也就不必去猜路径拼得对不对。
 */
async function copyImage(scope: NoteScope, src: string): Promise<void> {
  try {
    const ok = INLINE.test(src)
      ? await copyInline(src)
      : await bridge.imaging.copySource({ scope: REMOTE.test(src) ? undefined : scope, src })

    pushMessage(
      ok
        ? { title: '已复制图像', description: '原图已放进系统剪贴板。', tone: 'success' }
        : { title: '复制失败', description: '这张图取不到原文件，或系统没有接受它。', tone: 'error' }
    )
  } catch {
    pushMessage({ title: '复制失败', description: '这张图取不到原文件。', tone: 'error' })
  }
}

/** data:/blob: 只在当前页面有效，就地取字节再写剪贴板。 */
async function copyInline(src: string): Promise<boolean> {
  const response = await fetch(src)
  if (!response.ok) return false

  return bridge.imaging.copyImage(new Uint8Array(await response.arrayBuffer()))
}

/** 挂一层右键菜单；编辑器不认识右键，交给全局那一份菜单弹。 */
export function attachImageMenu(node: HTMLElement, scope: NoteScope, src: string): void {
  node.oncontextmenu = (event) => {
    contextMenu.show(event, [{ label: '复制', icon: Copy, onSelect: () => void copyImage(scope, src) }])
  }
}
