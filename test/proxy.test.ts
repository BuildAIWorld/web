import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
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
  const proxy = await vite({
    root: fileURLToPath(new URL('../', import.meta.url)),
    server: { port: 0, watch: null, ws: false },
    optimizeDeps: { noDiscovery: true },
    logLevel: 'error',
  })
  t.after(() => proxy.close())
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
