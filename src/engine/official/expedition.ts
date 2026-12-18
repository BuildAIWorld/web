import type { Scene } from '@babylonjs/core/scene'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Geometry } from '../geometry'

// One quad for the full chart. Coordinates denote cell centres, not corners.
export function chart(scene: Scene, side: number) {
  const a = -side / 2 - 0.5,
    b = a + side
  const plane = new Geometry()
  plane.face(
    [
      [a, -0.04, a],
      [b, -0.04, a],
      [b, -0.04, b],
      [a, -0.04, b],
    ],
    '#ffffff',
  )
  const mesh = plane.build(scene, 'matrix')
  mesh.material?.dispose()
  const shader = new ShaderMaterial(
    'chart grid',
    scene,
    {
      vertexSource: `precision highp float;
 attribute vec3 position;
 uniform mat4 worldViewProjection;
 varying vec2 p;
 void main(){p=position.xz+vec2(${(-a).toFixed(1)});gl_Position=worldViewProjection*vec4(position,1.);}`,
      fragmentSource: `precision highp float;
 varying vec2 p;
 float line(vec2 uv,float width){
 vec2 d=abs(fract(uv-.5)-.5)/max(fwidth(uv),vec2(.00001));
 return 1.-smoothstep(.0,width,min(d.x,d.y));}
 void main(){
 vec2 q=p/${side.toFixed(1)};
 float d=min(min(q.x,q.y),min(1.-q.x,1.-q.y));
 float shine=.5+.5*sin(p.x*.076+sin(p.y*.084))*cos(p.y*.05);
 vec3 color=mix(vec3(.026,.119,.177),vec3(.04,.206,.25),shine);
 color+=vec3(.13,.47,.53)*(.32*line(p,.78)+.4*line(p/16.,1.1)+.44*line(p/64.,1.4));
 color+=vec3(.13,.38,.4)*exp(-d*75.);
 color+=vec3(.24,.62,.59)*(1.-smoothstep(.0,.006,d));
 gl_FragColor=vec4(color,1.);}`,
    },
    { attributes: ['position'], uniforms: ['worldViewProjection'] },
  )
  shader.backFaceCulling = false
  mesh.material = shader
}

const palettes = [
  ['#90c963', '#abd765', '#155752', '#218366', '#60b85b', '#5affdc'],
  ['#de9953', '#f0ba5d', '#a04336', '#e46832', '#ffba39', '#ffbf61'],
  ['#82c4bb', '#c1e7d5', '#265371', '#247e8e', '#79dbc7', '#88e4ff'],
] as const

export function parcel(
  g: Geometry,
  x: number,
  z: number,
  y: number,
  zone: number,
  seed: number,
  owned: boolean,
  wood: number,
  ore: number,
  float: boolean,
  detail: boolean,
  prepared = false,
) {
  const [base, grass, dark, middle, tip, light] = palettes[zone % 3]!
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const water = y < 0.08
  const top = prepared ? '#c99c63' : water ? '#32bcce' : rand() < 0.52 ? base : grass
  if (!detail) {
    g.box(x, 0, z, 1, y, 1, top)
    return
  }
  if (float) {
    const depth = 0.48 + rand() * 0.49
    g.tier(x, -depth, z, 0.62 + rand() * 0.2, depth - 0.14, 0.99, '#384868')
    g.tier(x, -depth - 0.24 - rand() * 0.25, z, 0.06, 0.5, 0.65, '#233956')
    if (rand() < 0.44) g.tier(x + 0.22, -depth - 0.54, z + 0.14, 0.02, 0.32, 0.13, light, 5)
  }
  g.box(x, -0.15, z, 0.998, y + 0.1, 0.998, water ? '#1484a5' : '#92694f')
  g.box(x, y - 0.084, z, 0.998, 0.055, 0.998, water ? '#45e1e8' : '#cf9763')
  g.box(x, y - 0.046, z, 0.992, 0.046, 0.992, top)
  if (water) {
    for (let i = 0; i < 6; i++)
      g.box(
        x + rand() * 0.72 - 0.36,
        y + 0.004,
        z + rand() * 0.8 - 0.4,
        0.06 + rand() * 0.15,
        0,
        0.013,
        '#b4faff',
      )
    return
  }
  if (prepared) {
    for (let i = -2; i <= 2; i++)
      g.box(x + i * 0.13, y, z, 0.11, 0.027, 0.65, i % 2 ? '#9e653d' : '#af794e')
    for (const dx of [-0.4, 0.4]) {
      for (const dz of [-0.4, 0.4]) g.box(x + dx, y, z + dz, 0.056, 0.19, 0.056, '#734326')
      g.box(x + dx, y + 0.09, z, 0.035, 0.049, 0.81, '#f5d492')
    }
  }
  for (let i = 0; i < (prepared ? 0 : 16); i++) {
    const a = x + rand() * 0.9 - 0.45,
      b = z + rand() * 0.9 - 0.45
    g.tier(
      a,
      y + 0.003,
      b,
      0.025 + rand() * 0.09,
      0.01 + rand() * 0.06,
      0,
      i % 4 === 0 ? '#ffeb9e' : i % 2 ? grass : middle,
      5,
    )
  }
  if (wood && !prepared) {
    for (let i = 0; i < Math.min(4, 1 + Math.floor(wood / 7)); i++) {
      const u = x + [-0.14, 0.23, -0.31, 0.27][i]!,
        v = z + [0.12, 0.24, -0.24, -0.15][i]!
      const h = (0.55 + rand() * 0.46) * (i ? 0.63 : 1)
      g.tier(u + 0.05, y + 0.007, v + 0.01, 0.47 * h, 0, 0.47 * h, '#547d52', 7, 0.82)
      g.box(u, y, v, 0.06, h * 0.42, 0.06, '#835337')
      ;[dark, middle, tip].forEach((c, j) =>
        g.tier(u, y + h * (0.19 + 0.207 * j), v, h * (0.52 - 0.087 * j), 0.435 * h, 0, c, 7),
      )
    }
  }
  if (ore)
    for (let i = 0; i < Math.min(ore, 3); i++) {
      const u = x + 0.12 + i * 0.102,
        v = z - 0.33 + rand() * 0.066
      g.tier(u, y, v, 0.19, 0.095, 0.124, '#637684', 6)
      g.tier(u, y + 0.08, v, 0.107, 0.08 + rand() * 0.16, 0, i ? light : '#e6f3ee', 5)
    }
  if (owned) {
    g.box(x - 0.385, y, z - 0.345, 0.028, 0.71, 0.028, '#563b2c')
    g.box(x - 0.274, y + 0.51, z - 0.345, 0.23, 0.15, 0.026, '#ff5042')
  }
}
