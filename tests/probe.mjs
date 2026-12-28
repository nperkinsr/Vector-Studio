import assert from 'node:assert/strict'
import { launch } from './check.mjs'
let browser = await launch(),
  p = await browser.newPage()
p.on('console', (m) => console.log(m.text().slice(0, 200)))
await p.goto('http://127.0.0.1:5173/')
for (let n of ['rings', 'orbit', 'thin', 'summit', 'bloom', 'texture', 'noise', 'sharp', 'large']) {
  const metrics = await p.evaluate(async (n) => {
    const { standard, presets } = await import('/src/model.ts')
    const file = await (
      await fetch(
        (['orbit', 'summit', 'bloom'].includes(n) ? '/samples/' : '/tests/fixtures/') +
          n +
          (n === 'noise' ? '.jpg' : '.png'),
      )
    ).blob()
    const im = await createImageBitmap(file),
      w = im.width,
      h = im.height
    const worker = new Worker('/src/worker.ts', { type: 'module' })
    return new Promise((resolve) => {
      worker.onmessage = async ({ data: { result, error } }) => {
        if (error) {
          worker.terminate()
          resolve(error)
        }
        if (!result) return
        worker.terminate()
        const { check } = await import('/src/output.ts')
        const { raw, svg, ms, note } = await check(result, w, h, true)
        let c = document.createElement('canvas')
        c.width = w
        c.height = h
        let ctx = c.getContext('2d', { willReadFrequently: true })
        function read(img) {
          ctx.clearRect(0, 0, w, h)
          ctx.drawImage(img, 0, 0)
          return ctx.getImageData(0, 0, w, h).data
        }
        let a = read(im),
          img = new Image()
        img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
        await img.decode()
        let b = read(img),
          m = 0,
          u = 0,
          e = 0
        for (let i = 0; i < a.length; i += 4) {
          let x = a[i + 3] > 127 && (n !== 'thin' || a[i] < 128),
            y = b[i + 3] > 127
          m += x && y
          u += x || y
          for (let j = i; j < i + 3; j++)
            e += Math.abs((n !== 'thin' ? a[j] : 0) * a[i + 3] - b[j] * b[i + 3]) / 255
        }
        let samples = []
        if (n === 'rings')
          for (const [x, y] of [
            [180, 240],
            [210, 240],
            [300, 240],
            [405, 210],
            [10, 10],
          ]) {
            const pos = (y * w + x) * 8
            samples.push([...b.slice(pos, pos + 4)])
          }
        resolve({
          raw: raw.length,
          bytes: svg.length,
          ms: Math.round(ms),
          paths: svg.match(/<path/g)?.length,
          iou: m / u,
          mae: e / (w * h * 3),
          note,
          samples,
        })
      }
      worker.onerror = (e) => resolve(e.message)
      worker.postMessage({ id: 1, file, w, h, s: n === 'thin' ? presets['Line art'] : standard })
    })
  }, n)
  console.log(n, JSON.stringify(metrics))
  const floors = {
    rings: 0.98,
    orbit: 0.98,
    thin: 0.91,
    summit: 0.99,
    bloom: 0.985,
    texture: 0.985,
    noise: 0.999,
    sharp: 0.98,
    large: 0.999,
  }
  assert.ok(metrics.iou >= floors[n], n)
  if (n === 'rings') {
    const [dot, hole, rim, half, clear] = metrics.samples
    assert.ok(
      dot[0] > 245 &&
        dot[3] === 255 &&
        hole[3] === 0 &&
        rim[2] > 245 &&
        rim[3] === 255 &&
        Math.abs(half[3] - 128) < 4 &&
        clear[3] === 0,
    )
  }
}
await browser.close()
