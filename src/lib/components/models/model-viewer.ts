import {
  ACESFilmicToneMapping,
  AnimationMixer,
  Box3,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  LoopRepeat,
  MOUSE,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshNormalMaterial,
  MeshStandardMaterial,
  PCFShadowMap,
  PMREMGenerator,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGLRenderer,
  type AnimationAction,
  type AnimationClip,
  type Material,
  type Object3D,
  type SkinnedMesh,
  type Texture
} from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { Ground, type GroundKind } from './ground'
import { collectStats, type ModelStats } from './stats'
import { stageTheme, type StageTheme } from './stage-themes'
import type { DisplayMode } from './modes'

const EMPTY_EXTENT = 3.2
const MAX_PIXEL_RATIO = 2
const WARMUP_TIMEOUT = 1500
const VIEW_DIRECTION = new Vector3(0.62, 0.42, 1).normalize()

interface Swap {
  readonly mesh: Mesh
  readonly original: Material | Material[]
}

/** 相机位姿快照：引擎释放后重新载入时用来还原用户调好的视角。 */
export interface ModelViewSnapshot {
  readonly position: [number, number, number]
  readonly target: [number, number, number]
}

function disposeMaterial(material: Material): void {
  eachTexture(material, (texture) => texture.dispose())
  material.dispose()
}

function disposeObject(root: Object3D): void {
  root.traverse((object) => {
    const mesh = object as Mesh
    if (!mesh.isMesh || !mesh.geometry) return

    mesh.geometry.dispose()
    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      if (material) disposeMaterial(material)
    }

    // 蒙皮模型的骨骼贴图是另一份独立的 GPU 资源，几何销毁不会带走它
    const skinned = object as SkinnedMesh
    if (skinned.isSkinnedMesh) skinned.skeleton.dispose()
  })
}

/** 材质上的贴图逐个取出来：每张都是一次解码与显存上传，攒到首帧做就是一次长卡。 */
function eachTexture(material: Material, visit: (texture: Texture) => void): void {
  for (const value of Object.values(material)) {
    const texture = value as Texture | null
    if (texture && typeof texture === 'object' && texture.isTexture) visit(texture)
  }
}

/** 空场景也要有一块地板可站：给一个固定量级的包围盒顶上去。 */
function emptyBox(): Box3 {
  const half = EMPTY_EXTENT / 2
  return new Box3(new Vector3(-half, -half, -half), new Vector3(half, half, half))
}

/**
 * glTF 查看器。
 *
 * 出图完全按需：相机停下、模型不转的时候一帧都不画，连 requestAnimationFrame
 * 都停掉，闲置时不占 GPU 也不唤醒合成器。取景、缩放上下限、地面网格与阴影相机
 * 都跟着包围盒走，几厘米的零件和几十米的场景共用同一套默认参数。
 */
export class ModelViewer {
  private readonly renderer: WebGLRenderer
  private readonly scene = new Scene()
  private readonly camera: PerspectiveCamera
  private readonly controls: OrbitControls
  private readonly ground = new Ground()
  private readonly key: DirectionalLight
  private readonly fill: DirectionalLight
  private readonly rim: DirectionalLight
  private readonly holder = new Group()
  private readonly swaps: Swap[] = []
  private readonly overrides = new Map<DisplayMode, Material>()
  private readonly lightBase = { key: new Vector3(), fill: new Vector3(), rim: new Vector3() }

  private model: Object3D | null = null
  private mixer: AnimationMixer | null = null
  private action: AnimationAction | null = null
  private clips: AnimationClip[] = []
  private clipNames: string[] = []
  private clipIndex = 0
  private playing = false
  private frameAt = 0
  private shadowAt = 0
  private environment: Texture | null = null
  private loadedBox = new Box3()
  private center = new Vector3()
  private distance = 6
  private mode: DisplayMode = 'material'
  private theme: StageTheme = 'dark'
  private lightAngle = 0
  private sourceUrl: string | null = null
  private dirty = true
  private suspended = false
  private disposed = false
  private loadToken = 0
  private raf = 0

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' })
    this.renderer.setClearAlpha(0)
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO))
    this.renderer.toneMapping = ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = PCFShadowMap
    // 光与模型都不动，阴影贴图只在换模型时重算一次就够
    this.renderer.shadowMap.autoUpdate = false

    this.camera = new PerspectiveCamera(42, 1, 0.1, 1000)
    this.camera.position.set(2.6, 2, 3.4)

    this.controls = new OrbitControls(this.camera, canvas)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.075
    this.controls.screenSpacePanning = true
    this.controls.rotateSpeed = 0.9
    this.controls.zoomSpeed = 0.95
    this.controls.panSpeed = 0.85
    this.controls.autoRotateSpeed = 1.6
    this.controls.maxPolarAngle = Math.PI * 0.995
    this.controls.mouseButtons = { LEFT: MOUSE.ROTATE, MIDDLE: MOUSE.PAN, RIGHT: MOUSE.PAN }
    // 空场景只有一块网格，没有可看的东西，先关掉输入，载入成功再开
    this.controls.enabled = false

    this.scene.add(new HemisphereLight(0xdce9ff, 0x1b2028, 0.55))

    this.key = new DirectionalLight(0xffffff, 1.9)
    this.key.castShadow = true
    this.key.shadow.mapSize.set(2048, 2048)
    this.key.shadow.bias = -0.0006
    this.key.shadow.normalBias = 0.02

    this.fill = new DirectionalLight(0xa8c4ff, 0.45)
    this.rim = new DirectionalLight(0xffffff, 0.5)

    this.scene.add(this.key)
    this.scene.add(this.key.target)
    this.scene.add(this.fill)
    this.scene.add(this.rim)
    this.scene.add(this.ground.group)
    this.scene.add(this.holder)
    this.ground.setColors(stageTheme(this.theme))

    // OrbitControls 不自己发帧，交互信号得由这里把按需渲染的循环叫醒
    const element = this.renderer.domElement
    element.addEventListener('pointerdown', this.wake)
    element.addEventListener('pointermove', this.wake, { passive: true })
    element.addEventListener('wheel', this.wake, { passive: true })

    this.fit()
  }

  /** 监听器只认这个引用，dispose 时才摘得干净。 */
  private wake = (): void => {
    if (!this.controls.enabled) return
    this.schedule()
  }

  private tick = (): void => {
    this.raf = 0
    if (this.disposed) return

    const animated = this.advance()
    const moved = this.controls.update()
    if (moved || this.dirty || animated) {
      this.dirty = false
      this.renderer.render(this.scene, this.camera)
    }

    // 阻尼没走完、动画在播、匀速旋转还开着：下一帧继续
    if (moved || animated || (this.controls.autoRotate && this.model)) this.schedule()
  }

  /**
   * 动画只在播放时推进时间；停住时把计时清零，再播不会一下跳过暂停期间的一大段。
   *
   * 阴影贴图是手动重算的（静止时不重算），动画期间得主动刷，但按 25Hz 刷就够——
   * 每帧重画一遍 2048² 的阴影在核显上是纯浪费。
   */
  private advance(): boolean {
    const mixer = this.mixer
    if (!mixer || !this.playing) {
      this.frameAt = 0
      return false
    }

    const now = performance.now()
    mixer.update(this.frameAt ? Math.min((now - this.frameAt) / 1000, 0.1) : 0)
    this.frameAt = now

    if (now - this.shadowAt >= 40) {
      this.shadowAt = now
      this.renderer.shadowMap.needsUpdate = true
    }

    return true
  }

  private schedule(): void {
    if (this.raf || this.disposed || this.suspended) return
    this.raf = requestAnimationFrame(this.tick)
  }

  private invalidate(): void {
    this.dirty = true
    this.schedule()
  }

  /** 画布挂在舞台上：页内暂停绘制但保留模型、视角与动画进度。 */
  get element(): HTMLCanvasElement {
    return this.renderer.domElement
  }

  get loadedUrl(): string | null {
    return this.sourceUrl
  }

  resume(): void {
    if (this.disposed) return
    this.suspended = false
    this.frameAt = 0
    this.invalidate()
  }

  suspend(): void {
    if (this.suspended) return
    this.suspended = true
    if (this.raf) cancelAnimationFrame(this.raf)
    this.raf = 0
    this.frameAt = 0
  }

  resize(width: number, height: number): void {
    if (this.disposed || width < 2 || height < 2) return

    this.renderer.setSize(width, height, false)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
    this.invalidate()
  }

  async load(url: string, onProgress?: (ratio: number) => void): Promise<ModelStats> {
    const token = (this.loadToken += 1)
    this.sourceUrl = url

    try {
      const gltf = await new GLTFLoader().loadAsync(url, (event) => {
        if (onProgress && event.lengthComputable && event.total > 0) {
          onProgress(Math.min(1, event.loaded / event.total))
        }
      })

      // 连选两个文件时，先发的请求可能后到；离开页面后到的那份也不该再进场景
      if (this.disposed || token !== this.loadToken) {
        disposeObject(gltf.scene)
        throw new Error('模型已被新的文件取代')
      }

      this.ensureEnvironment()
      this.releaseModel()

      this.model = gltf.scene
      this.model.traverse((object) => {
        const mesh = object as Mesh
        if (!mesh.isMesh) return

        mesh.castShadow = true
        mesh.receiveShadow = true
        for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
          if (material && 'envMapIntensity' in material) material.envMapIntensity = 0.85
        }
      })

      this.holder.add(this.model)
      this.controls.enabled = true
      this.startAnimation(this.model, gltf.animations)

      // 统计要在换材质之前做：线框模式会把整套材质替成一个共享实例
      const stats = collectStats(this.model, gltf.animations.length)
      this.uploadTextures()
      this.loadedBox.setFromObject(this.model)
      this.fit()
      this.applyMode()
      await this.compile()
      return stats
    } catch (error) {
      if (token === this.loadToken) this.sourceUrl = null
      throw error
    }
  }

  /** 空场景只有一块不带光照的地面，环境贴图等真要显示模型时再生成。 */
  private ensureEnvironment(): void {
    if (this.environment) return

    const pmrem = new PMREMGenerator(this.renderer)
    const room = new RoomEnvironment()
    this.environment = pmrem.fromScene(room, 0.04).texture
    pmrem.dispose()
    disposeObject(room)

    this.scene.environment = this.environment
    this.scene.environmentIntensity = 0.45
  }

  private uploadTextures(): void {
    const model = this.model
    if (!model) return

    model.traverse((object) => {
      const mesh = object as Mesh
      if (!mesh.isMesh) return

      for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        if (material) eachTexture(material, (texture) => this.renderer.initTexture(texture))
      }
    })
  }

  /**
   * 把着色器编译挪到「正在载入」还挂着的时候做完。
   *
   * 否则第一批程序是在首帧里同步编译的，模型刚出现那一下就是一次长卡，用户的
   * 第一下拖动正好落在窗口里。个别驱动不支持并行编译，给个上限免得一直等。
   */
  private async compile(): Promise<void> {
    const ready = this.renderer.compileAsync(this.scene, this.camera).catch(() => undefined)
    const guard = new Promise<void>((resolve) => setTimeout(resolve, WARMUP_TIMEOUT))
    await Promise.race([ready, guard])
    this.invalidate()
  }

  /** 清空：模型、视角与所有展示选项一起回到没有模型时的默认状态。 */
  clear(): void {
    this.loadToken += 1
    this.sourceUrl = null
    this.releaseModel()
    this.loadedBox = new Box3()
    this.mode = 'material'
    this.theme = 'dark'
    this.lightAngle = 0
    this.ground.setKind('grid')
    this.ground.setColors(stageTheme('dark'))
    this.controls.autoRotate = false
    this.controls.enabled = false
    this.fit()
  }

  private boardBox(): Box3 {
    return this.loadedBox.isEmpty() ? emptyBox() : this.loadedBox
  }

  /**
   * 取景：球半径按包围盒对角线算，视距同时照顾横竖两个方向的视角。
   *
   * 相机站的方向固定在右前上方，落点抬到至少半高，模型才不会贴着画面下沿。
   */
  private fit(): void {
    const box = this.boardBox()
    const size = box.getSize(new Vector3())
    const center = box.getCenter(new Vector3())
    const radius = Math.max(size.length() * 0.5, 1e-4)

    const vertical = MathUtils.degToRad(this.camera.fov)
    const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * this.camera.aspect)
    const distance =
      Math.max(radius / Math.sin(vertical / 2), radius / Math.sin(Math.min(horizontal, Math.PI) / 2)) * 1.32

    this.distance = distance
    this.center.copy(center)
    this.center.y = Math.max(center.y, size.y * 0.5)

    this.camera.near = Math.max(radius / 1000, 0.001)
    this.camera.far = Math.max(radius * 200, 100)
    this.camera.updateProjectionMatrix()

    this.controls.minDistance = radius * 0.15
    this.controls.maxDistance = radius * 30

    this.ground.place(box)
    this.placeLights(radius)
    this.resetView()
  }

  /** 光源按模型半径摆在固定的右前上方，阴影相机刚好罩住模型。 */
  private placeLights(radius: number): void {
    const span = radius * 1.35
    const shadow = this.key.shadow.camera

    this.lightBase.key.set(-radius * 2.6, radius * 4.2, radius * 3.2)
    this.lightBase.fill.set(radius * 4.2, radius * 1.4, radius * 2.4)
    this.lightBase.rim.set(radius * 0.4, radius * 2.6, -radius * 5)

    shadow.left = -span
    shadow.right = span
    shadow.top = span
    shadow.bottom = -span
    shadow.near = radius * 0.05
    shadow.far = radius * 14
    shadow.updateProjectionMatrix()

    this.applyLights()
  }

  /** 整套灯绕竖直轴转一个方位角：高度不变，只换水平面上的朝向。 */
  private applyLights(): void {
    const radian = MathUtils.degToRad(this.lightAngle)
    const cos = Math.cos(radian)
    const sin = Math.sin(radian)
    const spin = (base: Vector3, target: Vector3): void => {
      target.set(base.x * cos + base.z * sin, base.y, base.z * cos - base.x * sin)
    }

    spin(this.lightBase.key, this.key.position)
    spin(this.lightBase.fill, this.fill.position)
    spin(this.lightBase.rim, this.rim.position)
    this.renderer.shadowMap.needsUpdate = true
  }

  resetView(): void {
    this.camera.position.copy(this.center).addScaledVector(VIEW_DIRECTION, this.distance)
    this.controls.target.copy(this.center)
    this.controls.update()
    this.invalidate()
  }

  snapshotView(): ModelViewSnapshot | null {
    if (!this.model) return null
    const { position } = this.camera
    const { target } = this.controls
    return {
      position: [position.x, position.y, position.z],
      target: [target.x, target.y, target.z]
    }
  }

  restoreView(view: ModelViewSnapshot): void {
    this.camera.position.set(view.position[0], view.position[1], view.position[2])
    this.controls.target.set(view.target[0], view.target[1], view.target[2])
    this.controls.update()
    this.invalidate()
  }

  setMode(mode: DisplayMode): void {
    if (mode === this.mode) return
    this.mode = mode
    this.applyMode()
  }

  private materialFor(mode: DisplayMode): Material {
    const cached = this.overrides.get(mode)
    if (cached) return cached

    const material =
      mode === 'wireframe'
        ? new MeshBasicMaterial({ wireframe: true, color: 0x7d8798 })
        : mode === 'normal'
          ? new MeshNormalMaterial()
          : new MeshStandardMaterial({ color: 0xdcdfe6, roughness: 0.62, metalness: 0 })

    this.overrides.set(mode, material)
    return material
  }

  private restoreMaterials(): void {
    for (const swap of this.swaps) swap.mesh.material = swap.original
    this.swaps.length = 0
  }

  private applyMode(): void {
    this.restoreMaterials()
    this.invalidate()

    const model = this.model
    if (!model || this.mode === 'material') return

    const material = this.materialFor(this.mode)
    model.traverse((object) => {
      const mesh = object as Mesh
      if (!mesh.isMesh) return

      this.swaps.push({ mesh, original: mesh.material })
      mesh.material = material
    })
  }

  setGround(kind: GroundKind): void {
    this.ground.setKind(kind)
    this.invalidate()
  }

  setTheme(theme: StageTheme): void {
    if (theme === this.theme) return
    this.theme = theme
    this.ground.setColors(stageTheme(theme))
    this.invalidate()
  }

  setLightAngle(angle: number): void {
    if (angle === this.lightAngle) return
    this.lightAngle = angle
    this.applyLights()
    this.invalidate()
  }

  setAutoRotate(on: boolean): void {
    this.controls.autoRotate = on
    this.invalidate()
  }

  /** 当前模型的动画清单与播放状态，控制栏据此决定显示哪些控件。 */
  get animation(): { names: string[]; index: number; name: string; playing: boolean } {
    return {
      names: this.clipNames,
      index: this.clipIndex,
      name: this.clipNames[this.clipIndex] ?? '',
      playing: this.playing
    }
  }

  /** 载入后停在第一帧，由用户手动开始播放。 */
  private startAnimation(model: Object3D, clips: AnimationClip[]): void {
    this.clips = clips
    this.clipNames = clips.map((clip, index) => clip.name || `动画 ${index + 1}`)
    if (clips.length === 0) return

    this.mixer = new AnimationMixer(model)
    this.clipIndex = 0
    this.playing = false
    this.action = this.activate(this.clipIndex)
    this.frameAt = 0
  }

  private activate(index: number): AnimationAction | null {
    const mixer = this.mixer
    const clip = this.clips[index]
    if (!mixer || !clip) return null

    const action = mixer.clipAction(clip)
    action.setLoop(LoopRepeat, Infinity)
    action.reset()
    action.paused = !this.playing
    action.play()
    mixer.update(0)
    return action
  }

  /** 切到指定动画并从第一帧重播；选择本身就是要看它动起来。 */
  setAnimation(index: number): void {
    const mixer = this.mixer
    if (!mixer || !this.clips[index]) return

    mixer.stopAllAction()
    this.clipIndex = index
    this.playing = true
    this.action = this.activate(index)
    this.frameAt = 0
    this.invalidate()
  }

  /** 播放/暂停，返回切换后的状态。没有动画的模型保持原样。 */
  toggleAnimation(): boolean {
    const action = this.action
    if (!action) return this.playing

    this.playing = !this.playing
    action.paused = !this.playing
    this.frameAt = 0
    this.invalidate()
    return this.playing
  }

  /**
   * 回到第一帧：暂停时停在起始姿势，播放时从头再走一遍。
   *
   * 混剪器的姿态是 update 时才写进骨骼的，光把时间归零不更新画面还停在原姿势，
   * 所以这里补一次 update(0) 把首帧压上去。
   */
  resetAnimation(): void {
    const action = this.action
    const mixer = this.mixer
    if (!action || !mixer) return

    action.reset()
    action.paused = !this.playing
    mixer.update(0)
    this.frameAt = 0
    this.invalidate()
  }

  private stopAnimation(): void {
    if (this.mixer && this.model) this.mixer.uncacheRoot(this.model)
    this.mixer = null
    this.action = null
    this.clips = []
    this.clipNames = []
    this.clipIndex = 0
    this.playing = false
    this.frameAt = 0
  }

  /** 截图：临时铺一层与舞台同色的底再拍，不然透明画布导出的是一张黑透图。 */
  async capture(): Promise<Blob> {
    const background = this.scene.background
    this.scene.background = new Color(stageTheme(this.theme).capture)
    this.renderer.render(this.scene, this.camera)

    const blob = await new Promise<Blob | null>((resolve) => {
      this.renderer.domElement.toBlob(resolve, 'image/png')
    })

    this.scene.background = background
    this.invalidate()
    if (!blob) throw new Error('画面导出失败')
    return blob
  }

  private releaseModel(): void {
    this.restoreMaterials()
    this.stopAnimation()
    if (this.model) {
      this.holder.remove(this.model)
      disposeObject(this.model)
      this.model = null
    }
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true

    if (this.raf) cancelAnimationFrame(this.raf)
    this.raf = 0

    const element = this.renderer.domElement
    element.removeEventListener('pointerdown', this.wake)
    element.removeEventListener('pointermove', this.wake)
    element.removeEventListener('wheel', this.wake)

    this.releaseModel()
    this.controls.dispose()
    this.ground.dispose()
    this.environment?.dispose()
    this.environment = null

    for (const material of this.overrides.values()) material.dispose()
    this.overrides.clear()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }
}
