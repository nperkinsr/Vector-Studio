import v from '@visioncortex/vtracer'
import { loadImage, createCanvas } from '@napi-rs/canvas'
import { createRequire } from 'node:module'
globalThis.require = createRequire(import.meta.url)
globalThis.__dirname = process.cwd()
const { potrace, init } = await import('esm-potrace-wasm')
await init()
for (let n of ['orbit', 'summit', 'thin', 'sharp', 'bloom']) {
  let im = await loadImage(
      (['thin', 'sharp'].includes(n) ? 'tests/fixtures/' : 'public/samples/') + n + '.png',
    ),
    g = createCanvas(960, 960).getContext('2d')
  g.drawImage(im, 0, 0)
  let img = g.getImageData(0, 0, 960, 960),
    b = new Uint8Array(img.data.buffer)
  for (let i = 0; i < b.length; i += 4) {
    if (n === 'thin') b.fill(b[i + 3] > 127 && b[i] < 128 ? 0 : 255, i, i + 3)
    b[i + 3] = n === 'thin' || b[i + 3] > 127 ? 255 : 0
  }
  for (let mode of ['spline', 'polygon', ...(n === 'thin' ? ['potrace'] : [])]) {
    let start = performance.now(),
      s =
        mode === 'potrace'
          ? await potrace(img, { extractcolors: false })
          : v.convertPixels(b, 960, 960, {
              mode,
              clustering: n === 'thin' ? 'bw' : 'color-cluster',
              filterSpeckle: 0,
              cornerThreshold: 45,
              maxColors: 64,
              layerDifference: 8,
            })
    let ms = performance.now() - start
    g.clearRect(0, 0, 960, 960)
    g.drawImage(await loadImage(Buffer.from(s)), 0, 0)
    let a = g.getImageData(0, 0, 960, 960).data,
      u = 0,
      m = 0
    for (let i = 0; i < b.length; i += 4) {
      let x = n === 'thin' ? b[i] < 128 : b[i + 3] > 127,
        y = a[i + 3] > 127 && (n !== 'thin' || a[i] < 128)
      u += x || y
      m += x && y
    }
    console.log(
      n,
      mode,
      s.length,
      Math.round(ms),
      m / u,
      s.match(/<path/g)?.length,
      mode === 'potrace' ? s.slice(0, 560) + s.slice(-150) : '',
    )
  }
}
