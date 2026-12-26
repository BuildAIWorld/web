import { Quaternion, Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import type { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import type { Scene } from '@babylonjs/core/scene.js'
import { Geometry } from './geometry.js'
import { drawExplorer, explorerPose, limbOrder, type Gesture } from '@myaiworld/assets/models.js'

type Travel = {
  runWeight?: number
  moving: number
  water: number
  swim: number
  air: number
  crouch: number
  ground?: (lateral: number, forward: number) => number
}
type Pose = (
  time: number,
  phase?: number,
  gesture?: Gesture,
  run?: boolean,
  weight?: number,
  feet?: readonly number[],
  travel?: Travel,
) => void
// The registry version still supplies the original four meshes. The candidate
// can instead attach a joint relative to any node it got from this host.
type Rig = {
  rig: (
    torso: TransformNode,
    face: TransformNode,
    attach: (name: string, draw: (g: Geometry) => void, parent?: TransformNode) => Mesh,
    seam: typeof bindSeam,
  ) => Pose
  strideLength: (run: boolean) => number
}
function articulated(model: object): model is Rig {
  return (
    'rig' in model &&
    typeof model.rig === 'function' &&
    'strideLength' in model &&
    typeof model.strideLength === 'function'
  )
}

// Each shared horizontal section is authored twice, once in each mesh's
// local coordinates. Rotate both copies halfway around the child pivot.
function bindSeam(parent: Mesh, child: Mesh) {
  const q = Quaternion.Identity(),
    matrix = Matrix.Identity(),
    v = Vector3.Zero()
  function edge(mesh: Mesh, y: number) {
    const source = mesh.getVerticesData('position')!
    const data = new Float32Array(source)
    const offsets: number[] = []
    for (let i = 0; i < source.length; i += 3) {
      if (Math.abs(source[i + 1]! - y) < 1e-6) offsets.push(i)
    }
    mesh.setVerticesData('position', data, true)
    return () => {
      Matrix.FromQuaternionToRef(q, matrix)
      for (const i of offsets) {
        v.set(source[i]!, 0, source[i + 2]!)
        Vector3.TransformNormalToRef(v, matrix, v)
        data[i] = v.x
        data[i + 1] = y + v.y
        data[i + 2] = v.z
      }
      mesh.updateVerticesData('position', data)
    }
  }
  const upper = edge(parent, child.position.y),
    lower = edge(child, 0)
  const previous = Vector3.Zero()
  return () => {
    const rotation = child.rotation
    if (previous.equals(rotation)) return
    previous.copyFrom(rotation)
    Quaternion.RotationYawPitchRollToRef(rotation.y, rotation.x, rotation.z, q)
    // The normalized midpoint of identity and q is the half rotation.
    q.w += 1
    q.normalize()
    upper()
    q.conjugateInPlace()
    lower()
  }
}

export function explorer(scene: Scene, model = 1) {
  const body = new Geometry(),
    head = new Geometry()
  const design = drawExplorer(model, body, head)
  const { style, w, scaleY, limb } = design
  const root = new TransformNode(style, scene)
  const torso = new TransformNode('spine', scene)
  torso.parent = root
  root.scaling.y = scaleY
  body.build(scene, 'outfit').parent = torso
  const face = head.build(scene, 'head')
  face.parent = torso
  function attach(name: string, draw: (g: Geometry) => void, parent: TransformNode = root) {
    const g = new Geometry()
    draw(g)
    const m = g.build(scene, name)
    m.parent = parent
    return m
  }
  if (articulated(design)) {
    const pose: Pose = design.rig(torso, face, attach, bindSeam)
    return { root, face, pose, stride: design.strideLength, articulated: true }
  }
  const limbs = limbOrder.map((part) => {
    const arm = part === 'arm'
    return attach(part, (g) => limb(g, arm), arm ? torso : root)
  })
  const pose: Pose = explorerPose(torso, face, limbs, w)
  return {
    root,
    face,
    pose,
    stride: (run: boolean) => (run ? 2.28 : 1.52),
    articulated: false,
  }
}
