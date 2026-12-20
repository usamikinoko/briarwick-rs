import { Box3, Mesh, Vector3, type Material, type Object3D } from 'three'

export interface ModelStats {
  readonly meshes: number
  readonly triangles: number
  readonly vertices: number
  readonly materials: number
  readonly animations: number
  readonly size: readonly [number, number, number]
}

function trianglesOf(geometry: Mesh['geometry']): number {
  const position = geometry.getAttribute('position')
  const count = geometry.index ? geometry.index.count : position ? position.count : 0
  return Math.floor(count / 3)
}

/** 模型里的几何体、材质与包围盒：参数卡片要说明的就是这几个量。 */
export function collectStats(root: Object3D, animations: number): ModelStats {
  let meshes = 0
  let triangles = 0
  let vertices = 0
  const materials = new Set<Material>()

  root.traverse((object) => {
    const mesh = object as Mesh
    if (!mesh.isMesh || !mesh.geometry) return

    meshes += 1
    triangles += trianglesOf(mesh.geometry)
    vertices += mesh.geometry.getAttribute('position')?.count ?? 0

    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      if (material) materials.add(material)
    }
  })

  const box = new Box3().setFromObject(root)
  const extent = box.isEmpty() ? new Vector3() : box.getSize(new Vector3())

  return {
    meshes,
    triangles,
    vertices,
    materials: materials.size,
    animations,
    size: [extent.x, extent.y, extent.z]
  }
}

/** 千位以上折成 K / M：参数卡一行放得下，也不至于数不清位数。 */
export function formatCount(value: number): string {
  if (value < 1000) return String(value)
  if (value < 1_000_000) return `${Number((value / 1000).toFixed(1))}K`
  return `${Number((value / 1_000_000).toFixed(2))}M`
}

/** 尺寸按量级取舍小数：几十米的场景留一位，毫米级的小件改用有效数字。 */
export function formatLength(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0'
  if (value >= 10) return value.toFixed(1)
  if (value >= 1) return value.toFixed(2)
  return value.toPrecision(2)
}
