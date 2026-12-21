import { createSignal } from 'solid-js'
import { bridge } from '$lib/bridge'
import { pushMessage } from '$lib/stores/message.svelte'
import { formatFileSize } from '$lib/utils/format'
import { COMPRESS_LIMITS } from './crop-params'
import { QUALITY_CEILING, extOfMime } from './convert-format'
import { decode, encodeAs, type EncodeExt } from './image-canvas'
import { exportImage } from './export'
import { ImageSession } from './session-base'
import { MAX_EDGE, MAX_PIXELS, planUpscale, upscaleCanvas, type UpscaleFactor } from './upscale'

export interface UpscaleSource {
  readonly element: HTMLImageElement
  readonly width: number
  readonly height: number
  readonly bytes: number
  readonly mime: string
  readonly name: string
}

export interface UpscaleResult {
  readonly blob: Blob
  readonly ext: EncodeExt
  readonly width: number
  readonly height: number
  readonly element: HTMLImageElement
}

export interface UpscaleParams {
  compress: boolean
  limit: number
}

const DEFAULT_PARAMS: UpscaleParams = { compress: false, limit: COMPRESS_LIMITS[1].bytes }

export class UpscaleSession extends ImageSession {
  private readonly imageState = createSignal<UpscaleSource | null>(null)
  private readonly factorState = createSignal<UpscaleFactor>(2)
  private readonly paramsState = createSignal<UpscaleParams>({ ...DEFAULT_PARAMS })
  private readonly resultState = createSignal<UpscaleResult | null>(null)
  private readonly splitState = createSignal(0.5)
  private readonly busyState = createSignal(false)
  private readonly progressState = createSignal(0)

  private token = 0

  get image(): UpscaleSource | null {
    return this.imageState[0]()
  }

  set image(value: UpscaleSource | null) {
    this.imageState[1](value)
  }

  get factor(): UpscaleFactor {
    return this.factorState[0]()
  }

  set factor(value: UpscaleFactor) {
    this.factorState[1](value)
  }

  get params(): UpscaleParams {
    return this.paramsState[0]()
  }

  set params(value: UpscaleParams) {
    this.paramsState[1](value)
  }

  get result(): UpscaleResult | null {
    return this.resultState[0]()
  }

  set result(value: UpscaleResult | null) {
    this.resultState[1](value)
  }

  get split(): number {
    return this.splitState[0]()
  }

  set split(value: number) {
    this.splitState[1](value)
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

  get plan() {
    const image = this.image
    if (!image) return null
    return planUpscale(image.width, image.height, this.factor)
  }

  clear(): void {
    this.token += 1
    this.image = null
    this.result = null
    this.split = 0.5
  }

  setFactor(factor: UpscaleFactor): void {
    if (this.factor === factor) return
    this.factor = factor
    this.result = null
    this.split = 0.5
  }

  setCompress(on: boolean): void {
    this.params = { ...this.params, compress: on }
    this.result = null
  }

  setLimit(bytes: number): void {
    if (this.params.limit === bytes) return
    this.params = { ...this.params, limit: bytes }
    this.result = null
  }

  setSplit(value: number): void {
    this.split = Math.min(1, Math.max(0, value))
  }

  async upscale(): Promise<void> {
    const image = this.image
    if (!image || this.busy) return

    const plan = planUpscale(image.width, image.height, this.factor)
    if (!plan.ok) {
      pushMessage({
        title: `${this.factor} 倍超出上限`,
        description:
          plan.reason === 'edge'
            ? `放大后单边不能超过 ${MAX_EDGE} 像素，换一张小一点的图或改用 2 倍。`
            : `放大后总像素不能超过 ${Math.round(MAX_PIXELS / 1_000_000)} 百万，换一张小一点的图或改用 2 倍。`,
        tone: 'error'
      })
      return
    }

    this.busy = true
    this.progress = 0
    const token = this.token
    try {
      const canvas = await upscaleCanvas(image.element, plan.width, plan.height, this.factor, (value) => {
        if (token === this.token) this.progress = value * 0.9
      })

      const ext = extOfMime(image.mime, image.name)
      const encoded = await encodeAs(canvas, {
        format: ext,
        quality: QUALITY_CEILING,
        limit: this.params.compress ? this.params.limit : 0,
        onProgress: (value) => {
          if (token === this.token) this.progress = 0.9 + value * 0.1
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
      this.split = 0.5
      pushMessage({
        title: '提升完成',
        description: `${plan.width}×${plan.height} · ${formatFileSize(encoded.blob.size)}`,
        tone: 'success'
      })
    } catch {
      pushMessage({ title: '提升失败', description: '这张图太大或编码出错。', tone: 'error' })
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

    this.image = {
      element,
      width: element.naturalWidth,
      height: element.naturalHeight,
      bytes: blob.size,
      mime: blob.type,
      name: blob instanceof File ? blob.name : 'clipboard.png'
    }
    this.result = null
    this.split = 0.5
    return element
  }
}

export const upscaleSession = new UpscaleSession()
