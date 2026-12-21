import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, resolve, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import ts from 'typescript'

const root = fileURLToPath(new URL('../../', import.meta.url))
test('UI, scene, blueprint and node stores keep independent dependency boundaries', () => {
  const rules: [string, RegExp][] = [
    ['web/src/ui', /^(web\/src\/engine|@babylonjs|world-node|@myaiworld\/world-node|node:)/],
    ['web/src/features', /^(web\/src\/engine|@babylonjs|world-node|@myaiworld\/world-node|node:)/],
    [
      'web/src/engine',
      /^(web\/src\/(ui|features|networks|i18n|app\/(?!scene))|react|world-node|@myaiworld\/(vara|world-node)|node:)/,
    ],
    ['packages/game-core/src/blueprints', /^(web|world-node|react|@babylonjs|node:)/],
    ['world-node/src/api', /^(web\/|world-node\/src\/(accounts|public)|react|@babylonjs)/],
    ['world-node/src/accounts', /^(web|world-node\/src\/(public|api)|react|@babylonjs)/],
    ['world-node/src/public', /^(web|world-node\/src\/(accounts|api)|react|@babylonjs)/],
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
