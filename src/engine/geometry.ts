import type { Scene } from '@babylonjs/core/scene.js'
import { Color3 } from '@babylonjs/core/Maths/math.color.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'

type Point = [number, number, number]
// Flat faces are batched into a single mesh, with baked lighting for the preview.
export class Geometry {
  data = new VertexData()
  positions: number[] = []
  colors: number[] = []
  indices: number[] = []
  face(points: Point[], hex: string, light = 1) {
    const start = this.positions.length / 3,
      c = Color3.FromHexString(hex)
    for (const point of points) {
      this.positions.push(...point)
      this.colors.push(c.r * light, c.g * light, c.b * light, 1)
    }
    for (let i = 2; i < points.length; i++) this.indices.push(start, start + i - 1, start + i)
  }
  // Stack polygon rings. Square rings are aligned to the land grid.
  tier(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    top: number,
    color: string,
    n = 4,
    aspect = 1,
  ) {
    const ring = (size: number, dy: number): Point[] =>
      Array.from({ length: n }, (_, i) => {
        const angle = ((i + 0.5) * Math.PI * 2) / n,
          r = size / (n === 4 ? Math.SQRT2 : 2)
        return [x + Math.cos(angle) * r, y + dy, z + Math.sin(angle) * r * aspect]
      })
    const bottom = ring(w, 0),
      cap = ring(top, h)
    if (top) this.face(cap, color)
    if (h > 0)
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n
        this.face(
          [bottom[i]!, cap[i]!, cap[j]!, bottom[j]!],
          color,
          0.78 + 0.15 * Math.sin((2 * Math.PI * j) / n - 1.1),
        )
      }
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: string) {
    this.tier(x, y, z, w, h, w, color, 4, d / w)
  }
  build(scene: Scene, name: string) {
    const mesh = new Mesh(name, scene)
    try {
      this.data.positions = this.positions
      this.data.colors = this.colors
      this.data.indices = this.indices
      // Ground carries shared normals. Later unlit cover and deposits only use baked colours.
      if (Array.isArray(this.data.normals)) {
        while (this.data.normals.length < this.positions.length) this.data.normals.push(0, 1, 0)
      }
      this.data.applyToMesh(mesh)
      const mat = new StandardMaterial(name, scene)
      mesh.material = mat
      mat.backFaceCulling = false
      mat.disableLighting = true
      mat.emissiveColor = Color3.White()
      mesh.isPickable = false
      return mesh
    } catch (error) {
      mesh.dispose(false, true)
      throw error
    }
  }
}
