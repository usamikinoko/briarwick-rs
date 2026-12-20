import { Box3, Color, Group, Mesh, PlaneGeometry, ShadowMaterial, ShaderMaterial, Vector3 } from 'three'
import type { StageThemeItem } from './stage-themes'

export type GroundKind = 'grid' | 'solid' | 'none'

const GRID_VERTEX = `
varying vec3 vWorld;

void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`

const GRID_FRAGMENT = `
varying vec3 vWorld;
uniform float uCell;
uniform float uOpacity;
uniform float uFadeNear;
uniform float uFadeFar;
uniform vec3 uMinor;
uniform vec3 uMajor;

float gridMask(vec2 coord) {
  vec2 d = fwidth(coord);
  vec2 g = abs(fract(coord - 0.5) - 0.5) / max(d, vec2(1e-6));
  return 1.0 - min(min(g.x, g.y), 1.0);
}

void main() {
  vec2 coord = vWorld.xz / uCell;
  float minor = gridMask(coord);
  float major = gridMask(coord / 5.0);
  float a = max(minor * 0.26, major * 0.52) * uOpacity;

  float dist = distance(vWorld, cameraPosition);
  a *= 1.0 - smoothstep(uFadeNear, uFadeFar, dist);
  if (a < 0.003) discard;

  vec3 col = mix(uMinor, uMajor, clamp(major, 0.0, 1.0));
  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

const SOLID_FRAGMENT = `
varying vec3 vWorld;
uniform vec3 uColor;
uniform float uFadeNear;
uniform float uFadeFar;

void main() {
  float dist = distance(vWorld, cameraPosition);
  float a = 1.0 - smoothstep(uFadeNear, uFadeFar, dist);
  if (a < 0.003) discard;

  gl_FragColor = vec4(uColor, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

function niceCell(value: number): number {
  const power = 10 ** Math.floor(Math.log10(value))
  const step = value / power
  return (step <= 1 ? 1 : step <= 2 ? 2 : step <= 5 ? 5 : 10) * power
}

function createGridMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: GRID_VERTEX,
    fragmentShader: GRID_FRAGMENT,
    transparent: true,
    depthWrite: false,
    uniforms: {
      uCell: { value: 0.1 },
      uOpacity: { value: 1 },
      uFadeNear: { value: 0.7 },
      uFadeFar: { value: 5 },
      uMinor: { value: new Color(0x27333f) },
      uMajor: { value: new Color(0x3f4e60) }
    }
  })
}

function createSolidMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: GRID_VERTEX,
    fragmentShader: SOLID_FRAGMENT,
    transparent: true,
    depthWrite: false,
    // 纯色地面要跟舞台底色对上：不走色调映射，颜色就是主题里给的那个值
    toneMapped: false,
    uniforms: {
      uColor: { value: new Color(0x1a212b) },
      uFadeNear: { value: 3 },
      uFadeFar: { value: 12 }
    }
  })
}

/**
 * 地面：网格、纯色两种铺法 + 一层接收阴影的暗面。
 *
 * 网格线与纯色面都在世界坐标里画，随到相机的距离淡出；格子尺寸与淡出半径按
 * 模型最大边长推，所以模型再大也只是脚下这片地板往外铺得更远。
 */
export class Ground {
  readonly group = new Group()

  private readonly grid: Mesh
  private readonly solid: Mesh
  private readonly shadow: Mesh
  private readonly gridMaterial = createGridMaterial()
  private readonly solidMaterial = createSolidMaterial()
  private readonly shadowMaterial = new ShadowMaterial({ color: 0x000000, opacity: 0.32 })

  constructor() {
    this.grid = new Mesh(new PlaneGeometry(1, 1), this.gridMaterial)
    this.grid.rotation.x = -Math.PI / 2
    this.grid.renderOrder = -1

    this.solid = new Mesh(new PlaneGeometry(1, 1), this.solidMaterial)
    this.solid.rotation.x = -Math.PI / 2
    this.solid.renderOrder = -2

    this.shadow = new Mesh(new PlaneGeometry(1, 1), this.shadowMaterial)
    this.shadow.rotation.x = -Math.PI / 2
    this.shadow.receiveShadow = true

    this.group.add(this.solid)
    this.group.add(this.grid)
    this.group.add(this.shadow)
    this.setKind('grid')
  }

  setKind(kind: GroundKind): void {
    this.grid.visible = kind === 'grid'
    this.solid.visible = kind === 'solid'
    this.shadow.visible = kind !== 'none'
    this.group.visible = kind !== 'none'
  }

  setColors(theme: StageThemeItem): void {
    ;(this.gridMaterial.uniforms.uMinor.value as Color).set(theme.gridMinor)
    ;(this.gridMaterial.uniforms.uMajor.value as Color).set(theme.gridMajor)
    ;(this.solidMaterial.uniforms.uColor.value as Color).set(theme.ground)
  }

  place(box: Box3): void {
    const size = box.getSize(new Vector3())
    const extent = Math.max(size.x, size.z, size.y, 1e-3)

    const gridFar = Math.max(extent * 17, 5)
    this.gridMaterial.uniforms.uCell.value = niceCell(extent / 6)
    this.gridMaterial.uniforms.uFadeNear.value = Math.max(extent * 2, 0.7)
    this.gridMaterial.uniforms.uFadeFar.value = gridFar

    const solidFar = Math.max(extent * 26, 12)
    this.solidMaterial.uniforms.uFadeNear.value = Math.max(extent * 6, 3)
    this.solidMaterial.uniforms.uFadeFar.value = solidFar

    this.resize(this.grid, gridFar * 2.6)
    this.resize(this.solid, solidFar * 2.6)
    this.resize(this.shadow, extent * 8)
    this.shadow.position.y = extent * 0.001
  }

  /** 顶点坐标就是世界尺寸，格子才对得上；换模型重建这块四个顶点的面最省事。 */
  private resize(mesh: Mesh, span: number): void {
    mesh.geometry.dispose()
    mesh.geometry = new PlaneGeometry(span, span)
  }

  dispose(): void {
    this.grid.geometry.dispose()
    this.solid.geometry.dispose()
    this.shadow.geometry.dispose()
    this.gridMaterial.dispose()
    this.solidMaterial.dispose()
    this.shadowMaterial.dispose()
  }
}
