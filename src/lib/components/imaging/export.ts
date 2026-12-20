import { bridge } from '$lib/bridge'
import { pushMessage } from '$lib/stores/message.svelte'
import type { EncodeExt } from './image-canvas'

/** 路径末段即文件名，用来在提示里写清落地的对象。 */
function baseName(path: string): string {
  const index = Math.max(path.lastIndexOf('\\'), path.lastIndexOf('/'))
  return index >= 0 ? path.slice(index + 1) : path
}

/** 目录部分：提示里只说去处，不带文件名。 */
function dirName(path: string): string {
  const index = Math.max(path.lastIndexOf('\\'), path.lastIndexOf('/'))
  return index > 0 ? path.slice(0, index) : path
}

/**
 * 四个子模块共用的下载出口。
 *
 * 落盘目录由设置决定，文件名固定是 briarwick-yymmddhhmmss，静默写出、不弹
 * 系统目录框；成败都只用一张提示卡片交代，工作区不跟着震动。
 */
export async function exportImage(blob: Blob, ext: EncodeExt): Promise<void> {
  try {
    const result = await bridge.imaging.saveImage(new Uint8Array(await blob.arrayBuffer()), ext)
    if (!result.ok) {
      pushMessage({
        title: '下载失败',
        description: '下载目录不可写，请到设置页换一个目录。',
        tone: 'error'
      })
      return
    }
    pushMessage({
      title: '已下载图像',
      description: `已把 ${baseName(result.path)} 下载到 ${dirName(result.path)}`,
      tone: 'success'
    })
  } catch {
    pushMessage({ title: '下载失败', tone: 'error' })
  }
}
