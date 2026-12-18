import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, resolve, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import ts from 'typescript'

const root = fileURLToPath(new URL('../../', import.meta.url))
test('UI, scene, blueprint and node stores keep independent dependency boundaries', () => {
  const rules: [string, RegExp][] = [
    ['frontend/src/ui', /^(frontend\/src\/engine|@babylonjs|world-node|node:)/],
    ['frontend/src/features', /^(frontend\/src\/engine|@babylonjs|world-node|node:)/],
    [
      'frontend/src/engine',
      /^(frontend\/src\/(ui|features|networks|i18n|app\/(?!scene))|react|world-node|@myaiworld\/vara|node:)/,
    ],
    ['packages/game-core/src/blueprints', /^(frontend|backend|world-node|react|@babylonjs|node:)/],
    ['world-node/src/accounts', /^(frontend|backend|world-node\/src\/public|react|@babylonjs)/],
    ['world-node/src/public', /^(frontend|backend|world-node\/src\/accounts|react|@babylonjs)/],
  ]
  for (const [folder, forbidden] of rules) {
    const directory = resolve(root, folder)
    for (const name of readdirSync(directory, { recursive: true, encoding: 'utf8' })) {
      if (!/\.tsx?$/.test(name)) continue
      const path = resolve(directory, name)
      const { importedFiles } = ts.preProcessFile(readFileSync(path, 'utf8'), true, true)
      for (const { fileName } of importedFiles) {
        const target = fileName.startsWith('.')
          ? relative(root, resolve(dirname(path), fileName))
              .split(sep)
              .join('/')
          : fileName
        assert.doesNotMatch(target, forbidden, folder + '/' + name + ' imports ' + target)
      }
    }
  }
})
