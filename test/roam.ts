// Local, synthetic and wallet-free. Only the scene receives these plots.
import type { Environment } from '@myaiworld/assets/schemas/landscape.mjs'
import { mountParcel } from '../src/engine/parcelScene'
import { setSceneEnvironment } from '../src/app/sceneTrees'
import { surroundings, type Site } from '../src/app/sceneParcel'

const element = (id: string) => document.getElementById(id)!
const canvas = document.querySelector('canvas')!
const actor = document.querySelector<HTMLSelectElement>('#actor')!
const sites: Site[] = []
for (let x = -3; x <= 3; x++)
  for (let z = -3; z <= 3; z++) {
    const elevation = x === 1 ? -2 : z > 0 ? (z === 1 || x === -1 ? 4 : 3) : x <= -2 ? 3 : 1
    const prepared = x === -1 && z === -1
    const wood = prepared || elevation < 0 || x >= 2 ? 0 : elevation === 4 ? 2 : 4
    const ore = prepared || elevation < 0 ? 0 : 2
    sites.push({
      id: 100 + sites.length,
      x,
      z,
      wood,
      ore,
      initial: [wood, ore],
      elevation,
      prepared,
    })
  }
const at = (x: number, z: number) => sites.find((p) => p.x === x && p.z === z)!
const landmarks = [
  ['start', 0, 0],
  ['shore', 1, 0],
  ['sand', 2, 0],
  ['ridge', 0, 1],
] as const
let home = at(0, 0)
let walk = true
const snapshot = () => surroundings(sites, home, 2).parcels
const season = document.querySelector<HTMLSelectElement>('#season')!
const water = document.querySelector<HTMLSelectElement>('#water')!
const ice = document.querySelector<HTMLSelectElement>('#ice')!
function climate() {
  const winter = season.value === 'winter'
  const weather = sites.map(({ x, z, elevation }): Environment & { x: number; z: number } => ({
    x,
    z,
    season: season.value as Environment['season'],
    ...(elevation <= 0
      ? { waterStyle: water.value, waterIce: Number(ice.value), iceSnow: winter ? 8000 : 0 }
      : {
          surface: x >= 2 ? 'sand' : x === 0 ? 'grass' : undefined,
          canopySnow: winter,
          slopeSnow: elevation === 4 || winter,
          groundSnow: winter,
        }),
  }))
  setSceneEnvironment(weather)
}
function locate() {
  element('location').textContent =
    home.elevation < 0
      ? '水面'
      : home.prepared
        ? '整地'
        : home.x >= 2 && home.elevation === 1
          ? '沙漠'
          : home.elevation === 4
            ? '雪山'
            : home.elevation === 3
              ? '山坡'
              : '松林'
  for (const [key, x, z] of landmarks)
    element(key).setAttribute('aria-pressed', String(home.x === x && home.z === z))
}
function visit(p: Site) {
  home = at(p.x, p.z)
  game.refresh(snapshot())
  locate()
}
for (let i = 1; i <= 24; i++) actor.add(new Option('角色 ' + String(i).padStart(2, '0'), String(i)))
climate()
function mount() {
  element('load').hidden = false
  const scene = mountParcel(
    canvas,
    snapshot(),
    (node) => {
      if (node) scene.act(node.kind)
    },
    visit,
    () => false,
    Number(actor.value),
    false,
    () => {
      element('load').hidden = true
    },
  )
  scene.view(walk)
  if (walk) scene.zoom(0.76)
  canvas.focus()
  return scene
}
let game = mount()
locate()
actor.onchange = () => {
  game.dispose()
  game = mount()
}
for (const [key, x, z] of landmarks)
  element(key).onclick = () => {
    visit(at(x, z))
    game.view(walk)
    if (walk) game.zoom(0.76)
    canvas.focus()
  }
for (const select of [season, ice, water])
  select.onchange = () => {
    climate()
    canvas.focus()
  }
element('view').onclick = () => {
  walk = !walk
  game.view(walk)
  element('view').textContent = walk ? '俯瞰' : '漫游'
  canvas.focus()
}
for (const key of ['wood', 'ore', 'prepare'] as const)
  element(key).onclick = () => {
    game.act(key)
    canvas.focus()
  }
window.addEventListener('pagehide', () => game.dispose(), { once: true })
