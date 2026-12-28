import { launch } from './check.mjs'
import assert from 'node:assert/strict'
for (const engine of ['chrome', 'webkit']) {
  const b = await launch(engine)
  try {
    const p = await b.newPage({
      isMobile: true,
      hasTouch: true,
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
    })
    await p.goto(process.env.URL || 'http://127.0.0.1:5173/')
    await p.waitForSelector('header .primary:enabled')
    await p.locator('input[type=file]').setInputFiles('public/samples/bloom.png')
    await p.getByRole('button', { name: 'Preset guide' }).tap()
    await p.locator('.preset-guide dt').last().scrollIntoViewIfNeeded()
    await p.getByRole('button', { name: 'Close preset guide' }).tap()
    await p.locator('.actions .trace').tap()
    await p.waitForSelector('header .primary:enabled')
    await p.locator('[title="Zoom in"]').tap()
    await p.locator('[title=Split]').tap()
    const pair = await p
      .locator('.pane img')
      .evaluateAll((imgs) => imgs.map((im) => [im.clientWidth, im.clientHeight]))
    assert.equal(pair.length, 2)
    assert.deepEqual(pair[0], pair[1])
    await p.locator('[title=Vector]').tap()
    await p.locator('header .primary').tap()
    await p.getByText('Download SVG').waitFor()
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    console.log(engine, 'mobile touch passed')
  } finally {
    await b.close()
  }
}
