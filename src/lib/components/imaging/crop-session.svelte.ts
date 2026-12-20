import { createSignal } from 'solid-js'
import { bridge } from '$lib/bridge'
import { pushMessage } from '$lib/stores/message.svelte'
import { formatFileSize } from '$lib/utils/format'
import {
  CUSTOM_RATIO,
  DEFAULT_PARAMS,
  aspectOf,
  centered,
  positive,
  rectFor,
  type CropParams,
  type CropShape,
  type Rect
} from './crop-params'
import {
  cropCanvas,
  decode,
  encode,
  wholeCanvas,
  type EncodeExt
} from './image-canvas'
import { exportImage } from './export'
import { ImageSession } from './session-base'

export interface SourceImage {
  readonly element: HTMLImageElement
  readonly width: number
  readonly height: number
  readonly bytes: number
}

export class CropSession extends ImageSession {
  private readonly imageState = createSignal<SourceImage | null>(null)
  private readonly rectState = createSignal<Rect | null>(null)
  private readonly paramsState = createSignal<CropParams>({ ...DEFAULT_PARAMS })
  private readonly busyState = createSignal(false)

  private token = 0

  get image(): SourceImage | null {
    return this.imageState[0]()
  }

  set image(value: SourceImage | null) {
    this.imageState[1](value)
  }

  get rect(): Rect | null {
    return this.rectState[0]()
  }

  set rect(value: Rect | null) {
    this.rectState[1](value)
  }

  get params(): CropParams {
    return this.paramsState[0]()
  }

  set params(value: CropParams) {
    this.paramsState[1](value)
  }

  get busy(): boolean {
    return this.busyState[0]()
  }

  set busy(value: boolean) {
    this.busyState[1](value)
  }

  clear(): void {
    this.token += 1
    this.image = null
    this.rect = null
  }

  crop(): void {
    const image = this.image
    if (!image) return
    this.setRect(rectFor(this.params, image.width, image.height))
  }

  setRect(rect: Rect): void {
    this.rect = rect

    const next = { ...this.params }
    if (next.shape === 'circle') {
      next.radius = Math.max(1, Math.round(rect.w / 2))
    }
    if (next.ratio === CUSTOM_RATIO && next.custom === 'pixel') {
      next.pixelW = Math.max(1, Math.round(rect.w))
      next.pixelH = Math.max(1, Math.round(rect.h))
    }
    this.params = next
  }

  setShape(shape: CropShape): void {
    if (this.params.shape === shape) return
    this.params = { ...this.params, shape }
    this.refit()
  }

  setRatio(id: string): void {
    if (this.params.ratio === id) return
    this.params = { ...this.params, ratio: id }
    this.refit()
  }

  setCustom(mode: CropParams['custom']): void {
    if (this.params.custom === mode) return
    const next = { ...this.params, custom: mode }
    if (mode === 'pixel' && this.rect) {
      next.pixelW = Math.max(1, Math.round(this.rect.w))
      next.pixelH = Math.max(1, Math.round(this.rect.h))
    }
    this.params = next
    this.refit()
  }

  setRatioValue(which: 'ratioW' | 'ratioH', value: string): void {
    this.params = { ...this.params, [which]: positive(value, this.params[which]) }
    this.refit()
  }

  setPixel(which: 'pixelW' | 'pixelH', value: string): void {
    this.params = { ...this.params, [which]: positive(value, this.params[which]) }
    const image = this.image
    if (!image || !this.rect) return

    const center = this.centerOf(this.rect)
    this.setRect(centered(center.x, center.y, this.params.pixelW, this.params.pixelH, image.width, image.height))
  }

  setRadius(value: string): void {
    this.params = { ...this.params, radius: positive(value, this.params.radius) }
    const image = this.image
    if (!image || !this.rect) return

    const side = Math.min(this.params.radius * 2, Math.min(image.width, image.height))
    const center = this.centerOf(this.rect)
    this.setRect(centered(center.x, center.y, side, side, image.width, image.height))
  }

  setCompress(on: boolean): void {
    this.params = { ...this.params, compress: on }
  }

  setLimit(bytes: number): void {
    this.params = { ...this.params, limit: bytes }
  }

  async copy(): Promise<void> {
    if (this.busy || !this.image) return

    this.busy = true
    try {
      const output = await this.produce()
      if (!output) return
      const bytes = new Uint8Array(await output.blob.arrayBuffer())
      const ok = await bridge.imaging.copyImage(bytes)
      pushMessage(
        ok
          ? { title: '已复制图像', description: formatFileSize(output.blob.size), tone: 'success' }
          : { title: '复制失败', description: '系统没有接受这张图像。', tone: 'error' }
      )
    } catch {
      pushMessage({ title: '复制失败', tone: 'error' })
    } finally {
      this.busy = false
    }
  }

  async save(): Promise<void> {
    if (this.busy || !this.image) return

    this.busy = true
    try {
      const output = await this.produce()
      if (output) await exportImage(output.blob, output.ext)
    } catch {
      pushMessage({ title: '导出失败', tone: 'error' })
    } finally {
      this.busy = false
    }
  }

  private async produce(): Promise<{ blob: Blob; ext: EncodeExt } | null> {
    const image = this.image
    if (!image) return null

    const canvas = this.rect
      ? cropCanvas(image.element, this.rect, this.params.shape)
      : wholeCanvas(image.element)
    return encode(canvas, this.params.compress ? this.params.limit : 0)
  }

  protected async attach(blob: Blob): Promise<HTMLImageElement | null> {
    const token = (this.token += 1)
    const element = await decode(blob)
    if (token !== this.token) return null

    this.image = {
      element,
      width: element.naturalWidth,
      height: element.naturalHeight,
      bytes: blob.size
    }
    this.rect = null

    this.params = {
      ...this.params,
      radius: Math.max(1, Math.round(Math.min(element.naturalWidth, element.naturalHeight) * 0.3)),
      pixelW: Math.max(1, Math.round(element.naturalWidth * 0.6)),
      pixelH: Math.max(1, Math.round(element.naturalHeight * 0.6))
    }
    return element
  }

  private refit(): void {
    const image = this.image
    const rect = this.rect
    if (!image || !rect) return

    const aspect = aspectOf(this.params)
    const width = Math.min(rect.w, image.width)
    const center = this.centerOf(rect)
    this.setRect(centered(center.x, center.y, width, width / aspect, image.width, image.height))
  }

  private centerOf(rect: Rect): { x: number; y: number } {
    return { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 }
  }
}

export const cropSession = new CropSession()
