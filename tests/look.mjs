import { launch } from './check.mjs'
let b = await launch(process.argv[2])
for (const mobile of [false, true]) {
  let p = await b.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1360, height: 860 },
    hasTouch: mobile,
  })
  p.on('pageerror', console.log)
  p.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 200))
  })
  await p.goto(process.env.URL || 'http://127.0.0.1:5173/')
  await p.waitForSelector('header .primary:enabled')
  await p.locator('img[alt=Vector]').evaluate((el) => el.decode())
  await p.screenshot({ path: mobile ? '/tmp/vmobile.png' : '/tmp/vstudio.png' })
  if (!mobile) {
    for (let level of ['Lossless', 'Balanced', 'Maximum']) {
      if (level !== 'Lossless') {
        await p.getByLabel('Optimisation level').selectOption(level)
        await p.getByText('Trace image', { exact: true }).click()
        await p.waitForSelector('header .primary:enabled')
      } else {
        await p.getByRole('button', { name: 'Optimisation', exact: true }).click()
      }
      console.log(level, await p.locator('footer').innerText())
      if (level === 'Balanced') {
        await p.getByRole('button', { name: 'Export SVG' }).click()
        const download = p.waitForEvent('download')
        await p.getByRole('button', { name: 'Download SVG' }).click()
        await (await download).saveAs('/tmp/Vector-Studio-Summit.svg')
      }
    }
  }
  await p.close()
}
await b.close()
