import { createSignal } from 'solid-js'
import { bridge } from '$lib/bridge'
import { pushMessage } from '$lib/stores/message.svelte'
import { formatFileSize } from '$lib/utils/format'
import {
  DEFAULT_PARAMS,
  QUALITY_CEILING,
  extOfMime,
  mimeOf,
  targetOf,
  volumeOf,
  type ConvertParams
} from './convert-format'
import { decode, encodeAs, wholeCanvas, type EncodeExt } from './image-canvas'
import { exportImage } from './export'
import { ImageSession } from './session-base'

export interface ConvertSource {
  readonly element: HTMLImageElement
  readonly width: number
  readonly height: number
  readonly bytes: number
  readonly mime: string
  readonly name: string
}

export interface ConvertResult {
  readonly blob: Blob
  readonly ext: EncodeExt
  readonly width: number
  readonly height: number
  readonly element: HTMLImageElement
}

export class ConvertSession extends ImageSession {
  private readonly imageState = createSignal<ConvertSource | null>(null)
  private readonly paramsState = createSignal<ConvertParams>({ ...DEFAULT_PARAMS })
  private readonly resultState = createSignal<ConvertResult | null>(null)
  private readonly busyState = createSignal(false)
  private readonly progressState = createSignal(0)

  private token = 0

  get image(): ConvertSource | null {
    return this.imageState[0]()
  }

  set image(value: ConvertSource | null) {
    this.imageState[1](value)
  }

  get params(): ConvertParams {
    return this.paramsState[0]()
  }

  set params(value: ConvertParams) {
    this.paramsState[1](value)
  }

  get result(): ConvertResult | null {
    return this.resultState[0]()
  }

  set result(value: ConvertResult | null) {
    this.resultState[1](value)
  }

  get busy(): boolean {
    return this.busyState[0]()
  }

  set busy(value: boolean) {
    this.busyState[1](value)
  }

  get progress(): number {
    return this.progressState[0]()
  }

  set progress(value: number) {
    this.progressState[1](value)
  }

  clear(): void {
    this.token += 1
    this.image = null
    this.result = null
  }

  setFormat(id: ConvertParams['format']): void {
    if (this.params.format === id) return
    this.params = { ...this.params, format: id }
    this.result = null
  }

  setVolume(id: string): void {
    if (this.params.volume === id) return
    this.params = { ...this.params, volume: id }
    this.result = null
  }

  get target(): EncodeExt | null {
    const image = this.image
    if (!image) return null
    return targetOf(this.params.format, image.mime, image.name)
  }

  async convert(): Promise<void> {
    const image = this.image
    if (!image || this.busy) return

    this.busy = true
    this.progress = 0
    const token = this.token
    try {
      const ext = targetOf(this.params.format, image.mime, image.name)
      const volume = volumeOf(this.params.volume)
      const encoded = await encodeAs(wholeCanvas(image.element), {
        format: ext,
        quality: QUALITY_CEILING,
        limit: volume.bytes,
        onProgress: (value) => {
          if (token === this.token) this.progress = value
        }
      })

      const element = await decode(encoded.blob)
      if (token !== this.token) return

      this.result = {
        blob: encoded.blob,
        ext: encoded.ext,
        width: element.naturalWidth,
        height: element.naturalHeight,
        element
      }
      pushMessage({
        title: '转换完成',
        description: `${ext.toUpperCase()} · ${formatFileSize(encoded.blob.size)}`,
        tone: 'success'
      })
    } catch {
      pushMessage({ title: '转换失败', description: '这张图编不进目标格式。', tone: 'error' })
    } finally {
      this.busy = false
      this.progress = 0
    }
  }

  async copy(): Promise<void> {
    const result = this.result
    if (!result || this.busy) return
    this.busy = true
    try {
      const bytes = new Uint8Array(await result.blob.arrayBuffer())
      const ok = await bridge.imaging.copyImage(bytes)
      pushMessage(
        ok
          ? { title: '已复制图像', description: formatFileSize(result.blob.size), tone: 'success' }
          : { title: '复制失败', description: '系统没有接受这张图像。', tone: 'error' }
      )
    } catch {
      pushMessage({ title: '复制失败', tone: 'error' })
    } finally {
      this.busy = false
    }
  }

  async save(): Promise<void> {
    const result = this.result
    if (!result || this.busy) return
    this.busy = true
    try {
      await exportImage(result.blob, result.ext)
    } finally {
      this.busy = false
    }
  }

  protected async attach(blob: Blob): Promise<HTMLImageElement | null> {
    const token = (this.token += 1)
    const element = await decode(blob)
    if (token !== this.token) return null

    const name = blob instanceof File ? blob.name : 'clipboard.png'
    this.image = {
      element,
      width: element.naturalWidth,
      height: element.naturalHeight,
      bytes: blob.size,
      mime: blob.type || mimeOf(extOfMime('', name)),
      name
    }
    this.result = null
    return element
  }
}

export const convertSession = new ConvertSession()
