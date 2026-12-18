import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer as vite } from 'vite'

test('login proxy preserves the browser origin and host for the signature challenge', async (t) => {
  const upstream = createServer((request, response) => {
    response.setHeader('Content-Type', 'application/json')
    response.end(JSON.stringify({ host: request.headers.host, origin: request.headers.origin }))
  })
  upstream.listen(0, '127.0.0.1')
  await once(upstream, 'listening')
  t.after(() => {
    upstream.close()
  })
  const addr = upstream.address()
  assert.ok(addr && typeof addr === 'object')
  const previous = process.env.PORT
  process.env.PORT = String(addr.port)
  t.after(() => {
    if (previous === undefined) delete process.env.PORT
    else process.env.PORT = previous
  })
  // A proxy-only server optimizes fewer dependencies. Sharing its cache with
  // the running game evicts the Polkadot modules used on the continent page.
  const cacheDir = await mkdtemp(join(tmpdir(), 'myaiworld-proxy-'))
  const proxy = await vite({
    root: fileURLToPath(new URL('../', import.meta.url)),
    cacheDir,
    server: { port: 0, watch: null, ws: false },
    optimizeDeps: { noDiscovery: true },
    logLevel: 'error',
  })
  t.after(async () => {
    await proxy.close()
    await rm(cacheDir, { recursive: true, force: true })
  })
  await proxy.listen()
  const address = proxy.httpServer?.address()
  assert.ok(address && typeof address === 'object')
  const host = '127.0.0.1:' + address.port
  const origin = 'http://' + host
  const response = await fetch(origin + '/api/auth/challenge', {
    method: 'POST',
    headers: { origin },
  })
  assert.deepEqual(await response.json(), { origin, host })
})
