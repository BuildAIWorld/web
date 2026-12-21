import { writeFileSync } from 'node:fs'
import { inspectOfficial, type OfficialModel } from '@myaiworld/assets/schemas/official.mjs'
import type { Environment } from '@myaiworld/assets/schemas/landscape.mjs'
import {
  drawCottage,
  landscape,
  deposit,
  model,
  parcel,
  type Landscape,
} from '@myaiworld/assets/models.js'
import { Geometry } from '../src/engine/geometry.js'
import { drawStructure } from '../src/engine/structure.js'
import { thumbnail } from './thumbnail.js'

const plot = {
  id: 1,
  x: 0,
  z: 0,
  dx: 0,
  dz: 0,
  elevation: 1,
  prepared: false,
  joined: true,
  wood: 0,
  ore: 0,
}
const slot = { x: 0, z: 0, slot: 0 }
function environment(state: Environment) {
  return new Map([['0,0', state]])
}

const seasons = [
  ['spring', '春'],
  ['summer', '夏'],
  ['autumn', '秋'],
  ['winter', '冬'],
] as const

function panels(id: string, item: OfficialModel) {
  const views: string[] = []
  function show(label: string, draw: (g: Geometry) => void) {
    const g = new Geometry()
    draw(g)
    views.push(
      `<figure><img alt="${label}" src="data:image/png;base64,${thumbnail(g)}"><figcaption>${label} <small>${g.indices.length / 3} 面</small></figcaption></figure>`,
    )
  }
  function terrain(label: string, elevation: number, style: Landscape, state: Environment) {
    show(label, (g) =>
      landscape(g, { ...plot, elevation }, [], { ...style, environment: environment(state) }),
    )
  }
  switch (item.format) {
    case 'tiers/1':
      show('外观', (g) => drawCottage(g, drawStructure, item, 0, 0, 0, 1))
      break
    case 'tree-palette/1':
      show('近景', (g) => deposit(g, { ...slot, kind: 'wood' }, plot, item))
      show('预览', (g) => model(g, [{ x: 0, z: 0, plot: { ...plot, wood: 3 } }], item))
      break
    case 'tree-model/1':
    case 'tree-model/2': {
      const models = [{ id, model: item }]
      const tree = (label: string, state: Environment) =>
        show(label, (g) =>
          deposit(g, { ...slot, kind: 'wood' }, plot, { models, environment: environment(state) }),
        )
      tree(item.near ? '近景' : '近景 · 基础轮廓', {})
      show('地块预览', (g) => model(g, [{ x: 1, z: 0, plot: { ...plot, wood: 3 } }], { models }))
      show(item.far ? '远景' : '远景 · 基础轮廓', (g) =>
        parcel(g, 0, 0, 0.217, 0, 1, false, 3, 0, false, true, false, { models }, plot),
      )
      if (item.format === 'tree-model/2') {
        for (const [season, label] of seasons) tree(label, { season })
        tree('挂雪', { season: 'winter', canopySnow: true })
      }
      break
    }
    case 'landscape/1':
      if (item.kind === 'ore')
        show('矿石', (g) =>
          deposit(g, { ...slot, kind: 'ore' }, plot, undefined, { rocks: [{ id, model: item }] }),
        )
      else {
        const ground = { ground: item }
        for (const [surface, label] of [
          ['grass', '草地'],
          ['soil', '泥土'],
          ['sand', '沙地'],
        ] as const) {
          const palette = item[surface]
          terrain(label, 1, ground, { surface })
          for (const [season, name] of seasons)
            if (palette[season]) terrain(label + ' · ' + name, 1, ground, { surface, season })
          if (palette.wet) terrain(label + ' · 湿润', 1, ground, { surface, wet: true })
          if (palette.snow) terrain(label + ' · 覆雪', 1, ground, { surface, groundSnow: true })
        }
      }
      break
    case 'mountain/1': {
      const mountains = [{ id, model: item }]
      const peak = (label: string, state: Environment) =>
        show(label, (g) =>
          model(g, [{ x: 1, z: 0, plot: { ...plot, elevation: 4 } }], undefined, {
            mountains,
            environment: environment(state),
          }),
        )
      peak('山形', {})
      for (const [season, label] of seasons) if (item.palette[season]) peak(label, { season })
      if (item.palette.wet) peak('湿润', { wet: true })
      peak('坡雪', { slopeSnow: true })
      break
    }
    case 'water/1': {
      const water = { water: new Map([[id, item]]) }
      terrain('水面', -1, water, { waterStyle: id })
      for (const [season, label] of seasons)
        if (item.palette[season]) terrain(label, -1, water, { waterStyle: id, season })
      terrain('半冰', -1, water, { waterStyle: id, waterIce: 5000 })
      terrain('冰上雪', -1, water, { waterStyle: id, waterIce: 5000, iceSnow: 7500 })
      terrain('满冰', -1, water, { waterStyle: id, waterIce: 10000 })
      break
    }
    default:
      throw Error('No preview adapter')
  }
  return views.join('')
}

// All names and IDs below come from the fixed registry or strict identifier grammar.
export function previewOfficial(root: string) {
  const { digest, groups } = inspectOfficial(root)
  const items = groups.flatMap((group) => group.items)
  const files = new Map(items.map((item) => [item.sha256, item.length]))
  const bytes = [...files.values()].reduce((sum, n) => sum + n, 0)
  const html = `<!doctype html><html lang="zh-Hans"><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Vara · 官方素材样稿</title>
<style>
body{max-width:1170px;margin:40px auto;padding:0 4%;font:16px/1.6 system-ui;color:#173d3c;background:#f7f6f0}
header{border-bottom:2px solid;padding-bottom:20px}h1,h2,h3,p{margin:6px 0}
h2{font-size:20px;margin-top:32px}h3{font-size:17px}small,code{font-size:13px;color:#476c68}
code{overflow-wrap:anywhere}article{margin:16px 0;background:white;border-radius:15px;padding:16px}
section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(166px,100%),1fr));gap:10px;margin-top:12px}
figure{margin:0;max-width:260px;min-width:0}img{display:block;width:100%;background:#e3f0ed;border-radius:10px}
figcaption{padding:6px 2px}figcaption small{display:block}article{break-inside:avoid}
</style>
<header>VARA　 /　官方素材 · 离线样稿<h1>资源校验通过</h1>
<p>${groups.length} 份清单　 ${items.length} 个条目　 ${files.size} 份正文　 ${bytes} 字节</p>
<small>批次 SHA-256　</small><code>${digest}</code>
<p>各版本分开展示。按单件居中取景，面数为当前样稿的三角形数。实际选用以游戏内场景为准。</p></header>
${groups
  .map(
    ({
      name,
      capability,
      revision,
      digest,
      items,
    }) => `<h2>${name}　<small>${capability} · 修订 ${revision}</small></h2>
<code>${digest}</code>
${items
  .map(
    ({ id, sha256, length, model }) => `<article><h3>${id}　<small>${length} 字节</small></h3>
<code>${sha256}</code><section>${panels(id, model)}</section></article>`,
  )
  .join('')}`,
  )
  .join('')}</html>`
  return { digest, html }
}

if (import.meta.main) {
  const [root, output] = process.argv.slice(2)
  if (!root || !output?.endsWith('.html') || process.argv.length !== 4)
    throw Error('Expected staging-directory new-file.html')
  const { digest, html } = previewOfficial(root)
  writeFileSync(output, html, { flag: 'wx' })
  console.log(digest)
}
