import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'

const website = new URL(process.env.VITE_WEBSITE_URL)
assert.equal(website.protocol, 'https:')
assert.ok(!website.username && !website.password)
const html = await readFile('dist/index.html', 'utf8')
assert.match(html, /src="\/web\/assets\//)
assert.match(html, /href="\/web\/logo.svg"/)
const files = await readdir('dist/assets')
assert.ok(!files.some((file) => file.startsWith('Continent-')))
const scripts = await Promise.all(
  files.filter((f) => f.endsWith('.js')).map((f) => readFile('dist/assets/' + f, 'utf8')),
)
const bundle = scripts.join('')
assert.ok(bundle.includes(website.href))
for (const marker of ['/api/', 'ws://127.0.0.1', 'injectedWeb3', '/vara/land/']) {
  assert.ok(!bundle.includes(marker), 'Unexpected game dependency in public map: ' + marker)
}
console.log('Static map assets and public entry checked')
