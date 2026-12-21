import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
  rmSync,
  symlinkSync,
  linkSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { fileURLToPath } from 'node:url'
import { installOfficial, inspectOfficial } from '@myaiworld/assets/schemas/official.mjs'
import { previewOfficial } from './preview.js'

const cwd = fileURLToPath(new URL('./', import.meta.resolve('@myaiworld/assets/package.json')))
function temp(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), 'official-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}
function pack(name: string, ...args: string[]) {
  execFileSync(process.execPath, ['schemas/pack' + name + '.mjs', ...args], { cwd })
}
const house = 'system/buildings/cottage-1.json'
const pond = 'default=system/terrain/lake.json'
function batch(dir: string, version = '1') {
  pack('-group', version, dir, 'first=' + house, 'second=' + house)
  pack('-water', version, dir, pond)
}

test('offline samples use the final bytes for all official catalogs and install exactly those files', (t) => {
  const stage = temp(t),
    target = temp(t)
  batch(stage)
  pack('', house, '1', stage)
  pack('-trees', 'system/resources/tree-green.json', '1', stage)
  pack('-models', '1', stage, 'pine=system/resources/pine.json')
  pack('-models', '--seasonal', '1', stage, 'maple=system/resources/maple-seasonal.json')
  pack(
    '-landscape',
    '1',
    stage,
    'ground=system/terrain/ground.json',
    'slate=system/resources/slate.json',
  )
  pack('-mountains', '1', stage, 'spire=system/terrain/spire.json')
  writeFileSync(join(stage, 'ignored.js'), 'throw Error("never include")')
  const report = previewOfficial(stage)
  assert.deepEqual(previewOfficial(stage), report)
  assert.doesNotMatch(report.html, /<script|https?:|never include|onclick/i)
  assert.match(report.html, /8 份清单/)
  assert.equal(report.html.match(/<article>/g)?.length, 10)
  for (const label of [
    '地块预览',
    '远景',
    '远景 · 基础轮廓',
    '挂雪',
    '泥土 · 湿润',
    '沙地 · 覆雪',
    '坡雪',
    '冰上雪',
    '满冰',
  ])
    assert.ok(report.html.includes('alt="' + label + '"'))
  const groups = installOfficial(stage, target, report.digest)
  assert.equal(groups.length, 8)
  assert.equal(readdirSync(target).length, 16)
  for (const file of readdirSync(target)) {
    assert.deepEqual(readFileSync(join(target, file)), readFileSync(join(stage, file)))
    if (file.length === 64) assert.ok(report.html.includes(file))
  }
  assert.deepEqual(previewOfficial(target), report)
})

test('a changed preview, stale last group or bad content cannot advance the first catalog', (t) => {
  const stage = temp(t),
    target = temp(t)
  batch(stage)
  const first = inspectOfficial(stage)
  pack('-water', '2', stage, pond)
  assert.throws(() => installOfficial(stage, target, first.digest), /digest mismatch/)
  assert.deepEqual(readdirSync(target), [])
  const { digest } = inspectOfficial(stage)
  pack('-water', '2', target, pond)
  const existing = readdirSync(target)
  assert.throws(() => installOfficial(stage, target, digest), /Increase revision for water/)
  assert.deepEqual(readdirSync(target), existing)
  const file = join(stage, first.groups.at(-1)!.items[0]!.sha256)
  const bytes = readFileSync(file)
  bytes[1] = 0
  writeFileSync(file, bytes)
  assert.throws(() => previewOfficial(stage), /water.json: default: Content mismatch/)
  assert.throws(() => installOfficial(stage, target, digest), /Content mismatch/)
  assert.deepEqual(readdirSync(target), existing)
})

test('reject missing, linked, wrong-purpose and oversized inputs and leave the destination unchanged', (t) => {
  const stage = temp(t),
    target = temp(t)
  assert.throws(() => inspectOfficial(stage), /No official/)
  batch(stage)
  const { digest, groups } = inspectOfficial(stage)
  const index = join(stage, 'water.json')
  const file = join(stage, groups[1]!.items[0]!.sha256)
  const body = readFileSync(file)
  writeFileSync(join(target, groups[1]!.items[0]!.sha256), 'damaged')
  assert.throws(() => installOfficial(stage, target, digest))
  assert.equal(
    readdirSync(target).some((n) => n.endsWith('.json') || n.endsWith('.lock')),
    false,
  )
  rmSync(file)
  assert.throws(() => previewOfficial(stage), /ENOENT/)
  symlinkSync(index, file)
  assert.throws(() => previewOfficial(stage))
  rmSync(file)
  writeFileSync(file, body)
  linkSync(file, join(stage, 'hardlink'))
  assert.throws(() => previewOfficial(stage), /Invalid input file/)
  writeFileSync(index, readFileSync(join(stage, 'index.json')))
  assert.throws(() => previewOfficial(stage), /water.json/)
  writeFileSync(index, Buffer.alloc(4097))
  assert.throws(() => previewOfficial(stage), /Invalid input file/)
})
