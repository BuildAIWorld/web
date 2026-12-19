import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import type { Scene } from '@babylonjs/core/scene.js'
import { Geometry } from './geometry.js'

// Append only. Each row fixes a public model ID to a silhouette and palette.
const looks = [
  ['ranger', 'ef8845', '37dfbc', '653735', 0],
  ['pilot', '235079', 'f69f49', '3c252f', 2],
  ['hood', '20785d', 'cad756', 'f2b453', 1],
  ['straw', '5b94bd', 'ffe394', '8d4934', 0],
  ['lamp', 'ac523a', 'ffd34b', '4c3638', 3],
  ['smith', '794337', '87ddda', '251f30', 1],
  ['captain', '203962', 'f9e0a4', '76442d', 2],
  ['scholar', '8056a3', 'f8c074', 'dedce3', 0],
  ['turban', '1a94a4', 'ffb638', '291e35', 3],
  ['winter', '4881c0', 'e1f6ff', '7a3524', 1],
  ['plume', '4c5a44', 'e04944', 'e8d9b0', 2],
  ['visor', '303b5e', '7cfaff', 'dfeaff', 0],
  ['braid', 'c25038', 'ffd56a', '603228', 2],
  ['pony', '4f77a1', 'ff9293', '211d34', 1],
  ['fox', '477553', 'ffc585', 'cd6237', 0],
  ['bonnet', 'dd7561', 'ffe8c1', '9b532a', 3],
  ['goggles', '4d6175', 'feba42', '7d3b22', 1],
  ['buns', 'ab4442', 'ffd173', '291b29', 0],
  ['beret', '134872', 'fafffc', 'f9c05d', 2],
  ['mage', '58448c', '8ee8fc', 'dec9ff', 1],
  ['diadem', '127481', 'ffd882', '302240', 3],
  ['ears', '4674a8', 'e5f4ff', '81353c', 0],
  ['veil', '802f57', 'ff904c', '15192a', 2],
  ['comms', 'e3eef3', 'fc5981', '3ac1c9', 1],
] as const

export type Gesture = 'wave' | 'celebrate' | 'wood' | 'ore' | 'prepare'
export function explorer(scene: Scene, model = 1) {
  const [style, c, a, h, tone] = looks[model - 1] ?? looks[0]
  const coat = '#' + c,
    trim = '#' + a,
    hair = '#' + h,
    skin = ['#ffca99', '#edaa76', '#c78055', '#915039'][tone]!
  const ink = '#242035',
    leather = '#533332',
    gold = '#ffcc65',
    white = '#fff4df'
  const root = new TransformNode(style, scene)
  const torso = new TransformNode('spine', scene)
  torso.parent = root
  const body = new Geometry(),
    head = new Geometry()
  const wide = ['smith', 'winter', 'lamp', 'turban'].includes(style)
  const long = ['braid', 'pony', 'bonnet', 'mage', 'diadem', 'veil', 'fox', 'ears'].includes(style)
  const w = wide ? 0.58 : long ? 0.46 : 0.51
  root.scaling.y = 0.94 + ((model * 7) % 11) * 0.01
  body.tier(0, 0.49, 0, w + 0.03, 0.62, w, coat, 8, 0.76)
  body.box(0, 0.72, 0.18, 0.045, 0.39, 0.035, trim)
  for (const x of [-1, 1]) {
    body.box(x * w * 0.29, 0.73, 0.155, 0.057, 0.35, 0.045, leather)
    body.box(x * w * 0.29, 0.81, 0.18, 0.06, 0.075, 0.025, gold)
  }
  body.tier(0, 0.62, 0, w + 0.05, 0.075, w + 0.05, leather, 8, 0.77)
  body.box(0, 0.63, 0.21, 0.104, 0.07, 0.03, gold)
  body.tier(0, 1.015, 0, 0.55, 0.12, 0.48, trim, 8, 0.87)
  if (long || style === 'hood' || style === 'plume') {
    body.tier(0, 0.43, 0, 0.68, 0.19, 0.53, coat, 8, 0.8)
    body.tier(0, 0.43, 0, 0.69, 0.035, 0.66, trim, 8, 0.8)
    body.tier(0, 0.49, -0.23, 0.69, 0.54, 0.48, trim, 6, 0.28)
  } else {
    body.box(0, 0.6, -0.285, 0.42, 0.43, 0.22, leather)
    body.box(0, 0.87, -0.307, 0.45, 0.14, 0.24, trim)
    body.box(0, 0.69, -0.397, 0.28, 0.135, 0.045, coat)
  }
  body.build(scene, 'outfit').parent = torso
  const box = head.box.bind(head)
  const hat = (y: number, d: number, height: number, top: number, color: string) =>
    head.tier(0, y, 0, d, height, top, color, 12, 0.96)
  head.tier(0, 0, 0, 0.49, 0.1, 0.61, skin, 8, 0.93)
  head.tier(0, 0.1, 0, 0.61, 0.38, 0.62, skin, 8, 0.93)
  box(0, 0.105, -0.195, 0.54, 0.39, 0.16, hair)
  hat(0.415, 0.71, 0.145, 0.5, hair)
  const lenses = ['scholar', 'goggles', 'pilot', 'smith'].includes(style)
  for (const x of [-1, 1]) {
    box(x * 0.28, 0.15, 0, 0.08, 0.116, 0.1, skin)
    box(x * 0.248, 0.275, 0.093, 0.089, 0.21, 0.173, hair)
    box(x * 0.132, 0.344, 0.248, 0.132, 0.036, 0.039, hair)
    box(x * 0.175, 0.137, 0.224, 0.062, 0.028, 0.022, '#e38567')
    if (lenses) {
      box(x * 0.121, 0.151, 0.273, 0.205, 0.176, 0.03, gold)
      box(x * 0.121, 0.17, 0.293, 0.166, 0.142, 0.025, style === 'scholar' ? '#b0efec' : '#324e65')
    }
    box(x * 0.119, 0.191, 0.31, 0.061, 0.096, 0.02, ink)
    box(x * 0.119 - 0.009, 0.246, 0.325, 0.024, 0.028, 0.012, white)
    if (long) box(x * 0.283, -0.16, -0.087, 0.102, 0.51, 0.21, hair)
    if (style === 'braid')
      for (let i = 0; i < 5; i++)
        box(
          x * (0.289 - i * 0.012),
          0.1 - i * 0.1,
          0.134,
          0.118,
          0.113,
          0.13,
          i === 4 ? trim : hair,
        )
    if (style === 'buns') head.tier(x * 0.3, 0.419, -0.05, 0.26, 0.189, 0.163, hair, 8)
    if (style === 'fox') head.tier(x * 0.21, 0.499, 0, 0.21, 0.21, 0.025, hair, 4)
    if (style === 'ears' || style === 'comms') {
      box(x * 0.325, 0.132, 0, 0.127, 0.205, 0.22, trim)
      if (style === 'comms') box(x * 0.362, 0.31, 0, 0.035, 0.357, 0.045, ink)
    }
  }
  box(0, 0.082, 0.264, 0.077, 0.019, 0.023, '#894739')
  if (wide) head.tier(0, -0.058, 0.078, 0.302, 0.14, 0.49, hair, 8, 0.92)
  switch (style) {
    case 'ranger':
    case 'straw':
    case 'bonnet':
    case 'plume':
    case 'mage': {
      const felt = style === 'mage' || style === 'plume' ? coat : '#f4bb62'
      hat(0.453, style === 'straw' ? 1.15 : 0.97, 0.053, 0.88, felt)
      hat(0.501, 0.69, style === 'mage' ? 0.41 : 0.172, style === 'mage' ? 0.026 : 0.48, felt)
      hat(0.509, 0.7, 0.063, 0.64, style === 'straw' ? coat : trim)
      if (style === 'plume') head.tier(-0.28, 0.51, 0.08, 0.119, 0.358, 0.022, trim, 6)
      if (style === 'bonnet') box(0.29, 0.465, 0.225, 0.145, 0.155, 0.084, coat)
      break
    }
    case 'pilot':
    case 'lamp':
    case 'goggles':
      hat(0.427, 0.747, 0.1, 0.746, trim)
      hat(0.526, 0.749, 0.159, 0.396, trim)
      box(0, 0.42, 0.3, 0.55, 0.046, 0.248, trim)
      if (style === 'lamp') {
        box(0, 0.465, 0.357, 0.21, 0.18, 0.07, ink)
        box(0, 0.485, 0.4, 0.152, 0.144, 0.026, white)
      }
      break
    case 'hood':
    case 'veil':
      hat(0.376, 0.785, 0.267, 0.447, coat)
      box(0, -0.059, -0.222, 0.71, 0.519, 0.268, coat)
      if (style === 'veil') box(0, 0.012, 0.246, 0.487, 0.142, 0.072, trim)
      break
    case 'captain':
    case 'beret':
      hat(0.413, 0.66, 0.126, 0.818, coat)
      hat(0.539, 0.818, 0.116, 0.484, style === 'captain' ? white : trim)
      box(0, 0.416, 0.302, 0.554, 0.04, 0.226, ink)
      box(0, 0.48, 0.359, 0.091, 0.111, 0.041, gold)
      break
    case 'turban':
    case 'winter':
    case 'ears':
      hat(0.445, 0.782, 0.186, 0.47, coat)
      hat(0.413, 0.784, 0.105, 0.78, trim)
      hat(0.624, 0.148, 0.098, 0.114, trim)
      break
    case 'visor':
      hat(0.319, 0.721, 0.29, 0.517, coat)
      box(0, 0.156, 0.265, 0.686, 0.189, 0.093, ink)
      box(0, 0.228, 0.32, 0.592, 0.052, 0.041, trim)
      break
    case 'diadem':
    case 'scholar':
      hat(0.421, 0.731, 0.066, 0.701, trim)
      for (const x of [-1, 0, 1])
        head.tier(0.193 * x, 0.452, 0.276, 0.114, x === 0 ? 0.202 : 0.124, 0.016, trim, 4)
      break
    case 'pony':
      box(0, 0.07, -0.38, 0.239, 0.524, 0.214, hair)
      box(0, 0.42, -0.306, 0.285, 0.097, 0.19, trim)
      break
    default:
      box(-0.101, 0.339, 0.223, 0.245, 0.17, 0.089, hair)
  }
  if (style === 'pilot') {
    for (const sign of [-1, 1]) {
      box(sign * 0.318, 0.13, 0, 0.104, 0.329, 0.17, leather)
      box(sign * 0.379, 0.228, 0, 0.043, 0.119, 0.122, gold)
    }
  }
  if (style === 'turban') {
    head.tier(0, 0.403, 0.376, 0.124, 0.107, 0.073, '#1eac98', 6)
    head.tier(0, 0.51, 0.359, 0.091, 0.179, 0.011, white, 5)
  }
  if (style === 'captain') {
    for (const sign of [-1, 1]) box(0.128 * sign, 0.491, 0.328, 0.156, 0.041, 0.043, gold)
  }
  const face = head.build(scene, 'head')
  face.parent = torso
  face.position.y = 1.115
  const limbs = [-1, 1].flatMap((side) =>
    [true, false].map((arm) => {
      const g = new Geometry()
      g.box(0, -0.443, 0, 0.181, 0.462, 0.198, arm ? coat : '#304560')
      g.box(0, -0.407, 0, 0.19, 0.081, 0.206, arm ? trim : leather)
      g.box(0, -0.551, 0.017, 0.187, 0.146, arm ? 0.193 : 0.279, arm ? skin : leather)
      const m = g.build(scene, arm ? 'arm' : 'boot')
      m.parent = arm ? torso : root
      m.position.set(side * (arm ? w * 0.5 + 0.087 : 0.125), arm ? 1.029 : 0.558, 0)
      return m
    }),
  )
  return {
    root,
    face,
    pose(time: number, phase = 0, gesture?: Gesture) {
      const swing = Math.sin(phase)
      const work = gesture === 'wood' || gesture === 'ore' || gesture === 'prepare'
      const strike = (1 + Math.sin(time * 9)) * 0.5
      torso.position.y = 0.011 * Math.sin(time * 3) + Math.abs(swing) * 0.034
      torso.rotation.x = work ? 0.12 + strike * (gesture === 'prepare' ? 0.52 : 0.22) : 0
      torso.rotation.y = gesture === 'wood' ? 0.58 * Math.sin(time * 9) : swing * 0.09
      face.rotation.y = phase || gesture ? 0 : Math.sin(time * 1.18) * 0.23
      face.rotation.x = 0.037 * Math.sin(time * 2.1)
      limbs.forEach((m, i) => {
        const arm = i % 2 === 0
        m.rotation.x = swing * 0.601 * (i === 0 || i === 3 ? 1 : -1)
        m.rotation.z = arm ? (i === 0 ? -1 : 1) * 0.087 : 0
        if (arm && work) m.rotation.x = -1.08 - (1 - strike) * (gesture === 'ore' ? 1.41 : 0.81)
        if (gesture === 'wave' && i === 2) m.rotation.z = 2.37 + 0.32 * Math.sin(time * 11)
        if (gesture === 'celebrate' && arm)
          m.rotation.z = (i === 0 ? -1 : 1) * (2.55 + 0.27 * Math.sin(time * 10))
      })
    },
  }
}
