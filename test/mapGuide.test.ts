import assert from 'node:assert/strict'
import test from 'node:test'
import { birthSuggestions, mapStage, guide } from '../src/features/genesis/mapGuide.js'
test('Vara offers a different next step for each player state', () => {
  assert.equal(mapStage(false, false, false), 'guest')
  assert.equal(mapStage(false, false, true), 'guest')
  assert.equal(mapStage(true, false, true), 'newcomer')
  assert.equal(mapStage(true, true, true), 'resident')
  for (const resident of [true, false]) assert.equal(mapStage(true, resident, false), 'readonly')
  for (const copy of Object.values(guide))
    assert.deepEqual(Object.keys(copy).sort(), Object.keys(guide.en).sort())
})

test('rapid birth clicks exclude the last result even outside the loaded viewport', async () => {
  const excluded: (number | undefined)[] = []
  const results: number[] = []
  const queue = birthSuggestions(async (current) => {
    excluded.push(current)
    return current === 0 ? 9000000 : 0
  })
  const click = () => queue.next(0, (id) => results.push(id), () => assert.fail())
  await Promise.all([click(), click(), click()])
  assert.deepEqual(excluded, [0, 9000000, 0])
  assert.deepEqual(results, [9000000, 0, 9000000])
})

test('manual picks cancel late and queued suggestions, errors preserve selection for retry', async () => {
  let resolve!: (id: number) => void
  let calls = 0
  let failed = 0
  let selected = 31
  const queue = birthSuggestions(async (current) => {
    calls++
    if (calls === 1) return new Promise<number>((done) => { resolve = done })
    assert.equal(current, 42)
    if (calls === 2) throw Error('WORLD_STOCK_PENDING')
    return 87
  })
  const click = () => queue.next(selected, (id) => { selected = id }, () => { failed++ })
  const pending = Promise.all([click(), click()])
  await Promise.resolve()
  selected = 42
  queue.cancel()
  resolve(61)
  await pending
  assert.equal(calls, 1)
  await click()
  assert.equal(failed, 1)
  assert.equal(selected, 42)
  await click()
  assert.equal(selected, 87)
})
