import { launch } from './check.mjs'
const b = await launch(),
  p = await b.newPage()
await p.goto('http://127.0.0.1:5173/')
for (let n of ['summit', 'bloom', 'orbit']) {
  console.log(
    n,
    await p.evaluate(async (n) => {
      const { standard } = await import('/src/model.ts'),
        { trace } = await import('/src/engine.ts'),
        { decode } = await import('/src/pixels.ts')
      const file = await (await fetch('/samples/' + n + '.png')).blob()
      const out = []
      for (let level of ['Lossless', 'Balanced', 'Maximum']) {
        const { raw, svg } = await trace(
          await decode({ file, w: 960, h: 960 }),
          { ...standard, level },
          () => {},
        )
        async function render(s) {
          const blob = new Blob([s], { type: 'image/svg+xml' })
          let img = new Image()
          img.src = URL.createObjectURL(blob)
          await img.decode()
          let c = document.createElement('canvas')
          c.width = c.height = 960
          let g = c.getContext('2d')
          g.drawImage(img, 0, 0)
          return g.getImageData(0, 0, 960, 960).data
        }
        let a = await render(raw),
          b = await render(svg),
          sum = 0,
          max = 0,
          count = 0
        for (let i = 0; i < a.length; i += 4) {
          let diff = Math.abs(a[i + 3] - b[i + 3])
          for (let j = i; j < i + 3; j++)
            diff = Math.max(diff, Math.abs(a[j] * a[i + 3] - b[j] * b[i + 3]) / 255)
          sum += diff
          max = Math.max(max, diff)
          if (diff > 64) count++
        }
        out.push({ level, bytes: svg.length, max, count, avg: sum / (960 * 960) })
      }
      return out
    }, n),
  )
}
await b.close()
