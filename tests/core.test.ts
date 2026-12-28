import { test } from 'node:test'
import assert from 'node:assert/strict'
import { filename, options, standard, presets } from '../src/model'
import { validate, paint, scale, palette, wrap } from '../src/svg'
import { prepare } from '../src/pixels'
import { Runner } from '../src/jobs'
const svg = wrap(12, 10, '<path fill="#abcdef" opacity="0.5" d="M1 3L4 5Z"/>')
test('safe SVG subset, recolour, opacity and viewport', () => {
  assert.equal(validate(svg), svg)
  assert.deepEqual(palette(svg), [['#abcdef', 1]])
  assert.match(
    validate(scale(paint(svg, { '#abcdef': '#070605' }), 60, 50)),
    /width="60".*viewBox="0 0 12 10".*#070605" opacity="0.5"/,
  )
  assert.equal(paint(svg, { '#abcdef': 'url(#x)' }), svg)
  for (const attack of [
    '<image href="data:image/png;base64,abc"/>',
    '<script/>',
    '<foreignObject/>',
    '<path onload="eval()"/>',
    '<path fill="url(x)"/>',
  ])
    assert.throws(() => validate(svg.replace('</svg>', attack + '</svg>')))
})
test('safe unique filenames', () => {
  let used = new Set<string>()
  assert.deepEqual(
    ['a', 'A', 'a.svg', 'foo/bar'].map((s) => filename(s, used)),
    ['a.svg', 'A-2.svg', 'a-3.svg', 'foo-bar.svg'],
  )
})
test('presets and style mapping', () => {
  assert.equal(options(presets['High detail']).maxColors, undefined)
  assert.ok(options(presets['Simplified vector']).simplify! > 1)
  assert.equal(options({ ...standard, style: 'Pixel edges' }).mode, 'pixel')
  assert.equal(options({ ...standard, style: 'Polygons' }).mode, 'polygon')
})
test('edge flood keeps an enclosed white island', () => {
  const data = new Uint8ClampedArray(5 * 5 * 4).fill(255)
  for (let p of [6, 7, 8, 11, 13, 16, 17, 18]) data.fill(0, p * 4, p * 4 + 3)
  const im = { width: 5, height: 5, data } as ImageData
  prepare(im, { ...standard, remove: true })
  assert.equal(data[3], 0)
  assert.equal(data[51], 255)
  prepare(im, { ...standard, remove: true, all: true })
  assert.equal(data[51], 0)
})
test('worker replacement discards stale messages and terminates', () => {
  const workers: any[] = []
  globalThis.Worker = class {
    dead = false
    constructor() {
      workers.push(this)
    }
    postMessage() {}
    terminate() {
      this.dead = true
    }
  } as any
  const runner = new Runner(),
    stages: string[] = []
  const run = () => runner.start({} as any, (msg) => stages.push(msg), assert.fail, assert.fail)
  run()
  run()
  workers[0].onmessage({ data: { id: 1, stage: 'stale' } })
  workers[1].onmessage({ data: { id: 2, stage: 'current' } })
  runner.cancel()
  workers[1].onmessage({ data: { id: 2, stage: 'late' } })
  assert.deepEqual(stages, ['current'])
  assert.ok(workers.every((w) => w.dead))
})

import { classify } from '../src/flat'
test('a blended edge does not borrow a distant third fill', () => {
  const width = 80,
    height = 50,
    data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const c =
        x < 20 ? [121, 95, 36] : x === 53 ? [132, 117, 43] : x < 53 ? [253, 225, 65] : [3, 21, 17]
      data.set([...c, 255], 4 * (y * width + x))
    }
  const im = { width, height, data } as ImageData
  const flat = classify(im, 3)!
  assert.equal(flat.colors.length, 3)
  for (let y = 0; y < height; y++)
    assert.notEqual(flat.labels[y * width + 53], flat.labels[y * width + 10])
  for (let y = 10; y < 20; y++) for (let x = 10; x < 20; x++) data[(y * width + x) * 4 + 3] = 100
  assert.equal(classify(im, 3), undefined)
})
