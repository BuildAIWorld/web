import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import type { Scene } from '@babylonjs/core/scene.js'
import { Geometry } from './geometry.js'

import { drawExplorer } from '../../../assets/system/characters/explorer.js'
import { explorerPose, limbOrder } from '../../../assets/system/characters/gestures.js'
export function explorer(scene: Scene, model = 1) {
  const body = new Geometry(),
    head = new Geometry()
  const { style, w, scaleY, limb } = drawExplorer(model, body, head)
  const root = new TransformNode(style, scene)
  const torso = new TransformNode('spine', scene)
  torso.parent = root
  root.scaling.y = scaleY
  body.build(scene, 'outfit').parent = torso
  const face = head.build(scene, 'head')
  face.parent = torso
  const limbs = limbOrder.map((part) => {
    const g = new Geometry()
    const arm = part === 'arm'
    limb(g, arm)
    const m = g.build(scene, part)
    m.parent = arm ? torso : root
    return m
  })
  return {
    root,
    face,
    pose: explorerPose(torso, face, limbs, w),
  }
}
