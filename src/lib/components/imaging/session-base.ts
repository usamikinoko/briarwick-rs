import { bridge } from '$lib/bridge'
import { askConfirm } from '$lib/stores/dialog.svelte'
import { pushMessage } from '$lib/stores/message.svelte'
import { HISTORY_LIMIT, readHistoryBlob, type HistoryItem } from './history'
import { historyStore } from './history-store.svelte'
import { thumbnail } from './image-canvas'

/**
 * 四个子模块的会话底座。
 *
 * 「选文件、粘剪贴板、从历史里取回、删历史」这一圈在裁剪、拼接、转换、
 * 提升里逐字相同，只有「把这张图摆进工作区」各有一套：裁剪是一张原图，
 * 拼接往队尾接一张，转换还要记住来源的 mime。这里把相同的部分收拢，
 * 子类只需实现 attach 与（拼接需要的）容量判断。
 */
export abstract class ImageSession {
  abstract busy: boolean

  /** 历史归四个子模块共用，这里只是把那份列表递给面板。 */
  get history(): readonly HistoryItem[] {
    return historyStore.items
  }

  async boot(): Promise<void> {
    await historyStore.boot()
  }

  /** 工作区还收不收新图：拼接满四张就不再收，其余模块恒为 true。 */
  protected accepting(): boolean {
    return true
  }

  async pick(file: File): Promise<void> {
    if (this.busy || !this.accepting() || !(await this.admit())) return

    this.busy = true
    try {
      const element = await this.attach(file)
      if (element) await this.persist(file, element)
    } catch {
      pushMessage({ title: '这张图读不出来', description: '文件可能已损坏或不是图像。', tone: 'error' })
    } finally {
      this.busy = false
    }
  }

  async paste(): Promise<void> {
    if (this.busy || !this.accepting() || !(await this.admit())) return

    this.busy = true
    try {
      const bytes = await bridge.imaging.pasteImage()
      if (!bytes) {
        pushMessage({ title: '剪贴板里没有图像', tone: 'info' })
        return
      }
      // 走一段新缓冲区：IPC 送来的视图背后可能是共享内存，Blob 只收普通的 ArrayBuffer
      const copy = new Uint8Array(bytes.byteLength)
      copy.set(bytes)
      const blob = new Blob([copy.buffer], { type: 'image/png' })
      const element = await this.attach(blob)
      if (element) await this.persist(blob, element)
    } catch {
      pushMessage({ title: '读取剪贴板失败', tone: 'info' })
    } finally {
      this.busy = false
    }
  }

  /** 从历史里再取一张回来：只摆回工作区，不重复记一条。 */
  async reopen(id: string): Promise<void> {
    if (this.busy || !this.accepting()) return

    this.busy = true
    try {
      const blob = await readHistoryBlob(id)
      if (!blob) {
        pushMessage({ title: '这张历史图像已不在', tone: 'info' })
        await historyStore.reload()
        return
      }
      await this.attach(blob)
    } catch {
      pushMessage({ title: '读取历史图像失败', tone: 'error' })
    } finally {
      this.busy = false
    }
  }

  async forget(id: string): Promise<void> {
    try {
      await historyStore.drop(id)
    } catch {
      pushMessage({ title: '删除历史图像失败', tone: 'error' })
    }
  }

  /** 满 30 张时先问一句：替换最旧的一张，还是这次不上传。 */
  protected async admit(): Promise<boolean> {
    if (this.history.length < HISTORY_LIMIT) return true
    return askConfirm({
      title: '历史图像已满',
      message: `最多保留 ${HISTORY_LIMIT} 张上传记录。继续上传会先删掉最旧的一张。`,
      confirmText: '上传并替换'
    })
  }

  /** 列表里的方图由拼接用，其余模块按原比例缩。 */
  protected thumbOf(element: HTMLImageElement): string {
    return thumbnail(element, 96)
  }

  protected async persist(blob: Blob, element: HTMLImageElement): Promise<void> {
    try {
      await historyStore.save({
        width: element.naturalWidth,
        height: element.naturalHeight,
        bytes: blob.size,
        thumb: this.thumbOf(element),
        blob
      })
    } catch {
      pushMessage({
        title: '历史图像未能保存',
        description: '存储空间不可用，这次上传不会被记住。',
        tone: 'error'
      })
    }
  }

  /** 把图摆进工作区，返回已经就位的元素；换图竞态下被作废时返回 null。 */
  protected abstract attach(blob: Blob): Promise<HTMLImageElement | null>
}
