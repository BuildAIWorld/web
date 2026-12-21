import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { isFileServingAllowed, resolveConfig } from 'vite'

test('the dev server mounts system icons and excludes submissions and experiments', async () => {
  const root = fileURLToPath(new URL('../', import.meta.url))
  const config = await resolveConfig({ root }, 'serve')
  assert.equal(resolve(config.publicDir), resolve(root, 'node_modules/@myaiworld/assets/system/static'))
  const serves = (file: string) =>
    isFileServingAllowed(config, '/@fs/' + resolve(root, '../assets', file).replaceAll('\\', '/'))
  assert.equal(serves('system/characters/explorer.ts'), false)
  assert.equal(serves('../experiments/simulation/world-evolution/world.js'), false)
  for (const path of [
    'src/api/server.ts',
    'src/accounts/originals.ts',
    'src/public/cache.ts',
    '.local/dev/postgres/PG_VERSION',
  ])
    assert.equal(serves('../world-node/' + path), false)
  for (const group of ['countries', 'cities', 'communities'])
    assert.equal(serves('organizations/' + group + '/README.md'), false)
})
