import { launch } from './check.mjs'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { unzipSync } from 'fflate'
const base = process.env.URL || 'http://127.0.0.1:5173/'
for (const engine of process.argv.slice(2).length
  ? process.argv.slice(2)
  : ['chrome', 'firefox', 'webkit']) {
  const b = await launch(engine)
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 800 }, acceptDownloads: true })
    p.setDefaultTimeout(18000)
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('request', (r) => {
      if (/^https?:/.test(r.url()) && !r.url().startsWith(base)) errors.push(r.url())
    })
    const btn = (name) => p.getByRole('button', { name, exact: true }),
      click = (name) => btn(name).click()
    const ready = () =>
      p.waitForFunction(
        () =>
          document.querySelector('header .primary:enabled') &&
          document.querySelector('img[alt=Vector]')?.naturalWidth,
      )
    const set = (name, value) => p.getByLabel(name, { exact: true }).selectOption(value)
    const upload = (files) => p.locator('input[type=file]').setInputFiles(files)
    async function get(name) {
      const d = p.waitForEvent('download')
      await click(name)
      return readFileSync(await (await d).path())
    }
    await p.goto(base)
    await ready()
    const legal = p.getByRole('navigation', { name: 'Software licence and source' })
    await legal.waitFor()
    const download = p.waitForEvent('download')
    await legal.getByRole('link', { name: 'Download source' }).click()
    const source = unzipSync(readFileSync(await (await download).path()))
    for (const name of JSON.parse(readFileSync('sources.json')).files) {
      assert.ok(readFileSync(name).equals(source['Vector-Studio/' + name]), 'Missing or stale ' + name)
    }
    for (const [file, original] of [
      ['LICENSE.txt', 'LICENSE'],
      ['THIRD-PARTY-NOTICES.txt', 'THIRD-PARTY-NOTICES.txt'],
      ['converter/NOTICES.txt', 'CONVERTER-NOTICES.txt'],
    ]) {
      const url = await legal.locator('a[href="./' + file + '"]').getAttribute('href')
      const res = await p.request.get(new URL(url, base).href)
      assert.ok((await res.body()).equals(readFileSync(original)))
    }
    console.log(engine, await p.locator('footer').innerText())
    await click('Preset guide')
    const guide = p.getByRole('dialog')
    assert.equal(
      await guide.locator('dt').count(),
      await p.getByLabel('Preset', { exact: true }).locator('option').count(),
    )
    assert.match(await guide.locator('dt:has(span)').innerText(), /Digital illustration/)
    await p.keyboard.press('Escape')
    await guide.waitFor({ state: 'hidden' })
    assert.equal(await btn('Preset guide').evaluate((el) => el === document.activeElement), true)
    await click('Compare')
    await p.getByLabel('Comparison position').fill('35')
    await click('Split')
    await click('Outline')
    await click('Outline')
    await p.locator('[title="Zoom in"]').click()
    await p.locator('[title="Fit to view"]').click()
    await click('Edit colours')
    await p.getByLabel('Hex colour').fill('#cc0099')
    await p.getByLabel('Hex colour').press('Enter')
    await p.locator('[title=Undo]').click()
    await p.locator('[title=Redo]').click()
    await p.waitForFunction(async () => {
      try {
        return (await (await fetch(document.querySelector('img[alt=Vector]').src)).text()).includes(
          '#cc0099',
        )
      } catch {
        return false
      }
    })
    const shown = await p.locator('img[alt=Vector]').evaluate(async (el) => (await fetch(el.src)).text())
    await click('Export SVG')
    const svg = (await get('Download SVG')).toString()
    assert.equal(svg, shown)
    assert.ok(!/image|script|href/.test(svg))
    await click('Optimisation')
    if (await btn('Compare versions').count()) {
      await click('Compare versions')
      await p.locator('.badge').filter({ hasText: 'Unoptimised' }).waitFor()
      await p.locator('.exit').click()
    }
    await p.getByRole('switch', { name: 'View unoptimised' }).click()
    await click('New project')
    await upload('tests/fixtures/thin.png')
    await set('Preset', 'Line art')
    await click('Trace image')
    await ready()
    await click('Background')
    await p.getByRole('switch', { name: 'Remove background' }).click()
    await click('Preview mask')
    await p.locator('img[alt=Mask]').waitFor()
    await p.locator('.exit').click()
    await click('New project')
    await set('Preset', 'Logo')
    const file = {
      name: 'orbit.png',
      mimeType: 'image/png',
      buffer: readFileSync('public/samples/orbit.png'),
    }
    await upload([file, file, { ...file, name: 'bad.png', buffer: Buffer.from('bad') }])
    await click('Trace all')
    await p.locator('.actions button').last().click()
    await p.getByText('Cancelled', { exact: false }).first().waitFor()
    await click('Trace all')
    await p.waitForFunction(() => document.querySelector('[title^="Export successful"]:enabled'))
    p.on('dialog', (d) => d.accept())
    const zip = unzipSync(await get('ZIP'))
    assert.deepEqual(Object.keys(zip), ['orbit.svg', 'orbit-2.svg'])
    await click('New project')
    await upload('public/samples/summit.png')
    for (let [style, mode, level] of [
      ['Polygons', 'Grayscale', 'Balanced'],
      ['Pixel edges', 'Colour', 'Maximum'],
      ['Curves', 'Colour', 'Off'],
    ]) {
      await set('Path style', style)
      await set('Colour mode', mode)
      await set('Optimisation level', level)
      await click('Trace image')
      await ready()
    }
    await click('New project')
    await upload('tests/fixtures/rings.webp')
    await set('Preset', 'High detail')
    await click('Trace image')
    await ready()
    await click('New project')
    await upload('tests/fixtures/noise.jpg')
    await set('Preset', 'Simplified vector')
    await click('Trace image')
    await ready()
    await p.setViewportSize({ width: 390, height: 844 })
    await p.locator('[title="Close settings"]').click()
    await p.locator('[title=Compare]').click()
    await p.locator('[title="Toggle settings"]').click()
    await p.locator('.actions').waitFor()
    assert.deepEqual(errors, [])
    console.log(engine, 'passed')
  } finally {
    await b.close()
  }
}
