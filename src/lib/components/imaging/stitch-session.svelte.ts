import { createSignal } from 'solid-js'
import { bridge } from '$lib/bridge'
import { pushMessage } from '$lib/stores/message.svelte'
import { formatFileSize } from '$lib/utils/format'
import { COMPRESS_LIMITS } from './crop-params'
import { decode, encode, squareThumb, type Encoded } from './image-canvas'
import { exportImage } from './export'
import { ImageSession } from './session-base'
import { composeStitch } from './stitch-canvas'
import { STITCH_LIMIT, layoutOf, planStitch, type StitchLayoutId } from './stitch-layout'

export interface StitchImage {
  readonly id: number
  readonly element: HTMLImageElement
  readonly width: number
  readonly height: number
  readonly bytes: number
  readonly thumb: string
}

export interface StitchParams {
  compress: boolean
  limit: number
}

const DEFAULT_PARAMS: StitchParams = { compress: false, limit: COMPRESS_LIMITS[1].bytes }

export class StitchSession extends ImageSession {
  private readonly imagesState = createSignal<readonly StitchImage[]>([])
  private readonly layoutState = createSignal<StitchLayoutId>('v2')
  private readonly paramsState = createSignal<StitchParams>({ ...DEFAULT_PARAMS })
  private readonly busyState = createSignal(false)

  private token = 0
  private seq = 0

  get images(): readonly StitchImage[] {
    return this.imagesState[0]()
  }

  set images(value: readonly StitchImage[]) {
    this.imagesState[1](value)
  }

  get layout(): StitchLayoutId {
    return this.layoutState[0]()
  }

  set layout(value: StitchLayoutId) {
    this.layoutState[1](value)
  }

  get params(): StitchParams {
    return this.paramsState[0]()
  }

  set params(value: StitchParams) {
    this.paramsState[1](value)
  }

  get busy(): boolean {
    return this.busyState[0]()
  }

  set busy(value: boolean) {
    this.busyState[1](value)
  }

  get kind() {
    return layoutOf(this.layout)
  }

  get plan() {
    return planStitch(
      this.images.map(({ width, height }) => ({ width, height })),
      this.kind
    )
  }

  get full(): boolean {
    return this.images.length >= STITCH_LIMIT
  }

  protected override accepting(): boolean {
    return !this.full
  }

  protected override thumbOf(element: HTMLImageElement): string {
    return squareThumb(element, 96)
  }

  remove(id: number): void {
    this.images = this.images.filter((image) => image.id !== id)
  }

  clear(): void {
    this.token += 1
    this.images = []
  }

  setLayout(id: StitchLayoutId): void {
    this.layout = id
  }

  setCompress(on: boolean): void {
    this.params = { ...this.params, compress: on }
  }

  setLimit(bytes: number): void {
    this.params = { ...this.params, limit: bytes }
  }

  async copy(): Promise<void> {
    if (this.busy || this.images.length === 0) return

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
    if (this.busy || this.images.length === 0) return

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

  private async produce(): Promise<Encoded | null> {
    const plan = this.plan
    if (!plan) return null
    return encode(
      composeStitch(
        this.images.map((image) => image.element),
        plan,
        null
      ),
      this.params.compress ? this.params.limit : 0
    )
  }

  protected async attach(blob: Blob): Promise<HTMLImageElement | null> {
    const token = (this.token += 1)
    const element = await decode(blob)
    if (token !== this.token || this.images.length >= STITCH_LIMIT) return null

    this.images = [
      ...this.images,
      {
        id: (this.seq += 1),
        element,
        width: element.naturalWidth,
        height: element.naturalHeight,
        bytes: blob.size,
        thumb: squareThumb(element, 96)
      }
    ]
    this.fitLayout()
    return element
  }

  private fitLayout(): void {
    const count = this.images.length
    if (this.kind.cols * this.kind.rows >= count) return

    if (count >= 4) {
      this.layout = 'grid4'
      return
    }
    const vertical = this.kind.cols === 1
    this.layout = vertical ? (count === 3 ? 'v3' : 'v2') : count === 3 ? 'h3' : 'h2'
  }
}

export const stitchSession = new StitchSession()
