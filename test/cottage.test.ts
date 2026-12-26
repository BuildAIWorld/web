import { sample as officialSample } from '@myaiworld/assets/node'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { catalog, preview, purpose } from '@myaiworld/assets/schemas/cottage.mjs'
import { cottage } from '@myaiworld/assets/models.js'
import { loadCottage } from '../src/engine/cottage.js'

const body = JSON.stringify(cottage)
const record = {
  format: 'catalog/1',
  purpose,
  capability: 'tiers/1',
  length: body.length,
  revision: 2,
  sha256: createHash('sha256').update(body).digest('hex'),
}

test('preview limits apply before drawing, including duplicate keys and scaled geometry', () => {
  assert.deepEqual(
    preview(readFileSync(officialSample('buildings', 'cottage-1'))),
    cottage,
  )
  for (const text of [
    body.replace('{', '{"format":"tiers/1",'),
    body.replace('680', '680.00000000000001'),
    body.replace('core:oak', 'https://example.org'),
    body.replace('680', '1001'),
    body.replace('490', '1501'),
    body.replace('680', '0'),
    body.replace('550', '-1'),
    body.replace('tiers/1', 'tiers/2'),
    JSON.stringify({ ...cottage, parts: Array(17).fill(cottage.parts[0]) }),
    JSON.stringify({ ...cottage, script: 'alert()' }),
    '['.repeat(4097),
  ])
    assert.throws(() => preview(Buffer.from(text)))
  assert.throws(() => preview(Buffer.from([255])))
  for (const change of [
    { purpose: 'private' },
    { capability: 'tiers/2' },
    { length: 4097 },
    { revision: -1 },
    { url: 'file:' },
    { sha256: 'abc' },
  ])
    assert.throws(() => catalog(Buffer.from(JSON.stringify({ ...record, ...change }))))
})

test('recheck catalog and cached bytes, reject replay, changed targets and late responses', async (t) => {
  const cache = new Map<string, string>()
  const store = {
    getItem: (k: string) => cache.get(k) ?? null,
    setItem: (k: string, v: string) => cache.set(k, v),
  }
  let current = record,
    content = body,
    downloads = 0,
    applied = 0,
    offline = false
  let onDownload = () => {}
  t.mock.method(globalThis, 'fetch', async (url: string, options: RequestInit) => {
    assert.equal(options.credentials, 'omit')
    assert.equal(options.redirect, 'error')
    assert.equal(options.referrerPolicy, 'no-referrer')
    if (offline) throw Error('offline')
    if (url === '/api/resources/cottage.json') return Response.json(current)
    assert.equal(url, '/api/resources/' + current.sha256)
    downloads++
    onDownload()
    return new Response(content, { headers: { 'content-type': 'application/json' } })
  })
  const controller = new AbortController()
  const load = () =>
    loadCottage(controller.signal, store, (plan) => {
      assert.deepEqual(plan, cottage)
      applied++
    })
  await load()
  await load()
  assert.equal(downloads, 1)
  const key = [...cache.keys()].find((k) => k.endsWith('/body'))!
  cache.set(key, body.replace('680', '690'))
  await load()
  assert.equal(downloads, 2)
  current = { ...record, revision: 1 }
  await assert.rejects(load, /Stale/)
  current = { ...record, sha256: '0'.repeat(64) }
  await assert.rejects(load, /conflicting/)
  current = { ...record, revision: 3 }
  cache.delete(key)
  offline = true
  await assert.rejects(load, /offline/)
  offline = false
  content = body + ' '
  await assert.rejects(load, /Oversized/)
  content = body.replace('680', '690')
  await assert.rejects(load, /Digest/)
  content = body
  onDownload = () => {
    current = { ...record, revision: 4 }
  }
  await assert.rejects(load, /Stale/)
  onDownload = () => controller.abort()
  await assert.rejects(load)
  assert.equal(applied, 3)
})
