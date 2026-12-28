import { filename, type Result } from './model'
import { validate } from './svg'
export const bytes = (n: number) =>
  n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(2) + ' MB'
export const delta = (a: number, b: number) => (b > a ? '+' : '') + ((b / a - 1) * 100).toFixed(1) + '%'
export const asBlob = (svg: string) => new Blob([svg], { type: 'image/svg+xml' })
export function download(file: Blob, name: string) {
  const url = URL.createObjectURL(file),
    a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
export async function zip(files: { name: string; svg: string }[]) {
  const { zip, strToU8 } = await import('fflate'),
    used = new Set<string>()
  const entries = Object.fromEntries(
    files.map(({ name, svg }) => [filename(name, used), strToU8(validate(svg))]),
  )
  zip(entries, (err, data) => {
    if (err) alert(err.message)
    else download(new Blob([new Uint8Array(data)]), 'vectors.zip')
  })
}
async function render(svg: string, w: number, h: number) {
  const url = URL.createObjectURL(asBlob(svg)),
    im = new Image()
  try {
    im.src = url
    await im.decode()
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const g = c.getContext('2d')!
    g.drawImage(im, 0, 0, w, h)
    return g.getImageData(0, 0, w, h).data
  } finally {
    URL.revokeObjectURL(url)
  }
}
export async function check(r: Result, width: number, height: number, lossless: boolean) {
  const factor = Math.min(1, 2048 / Math.max(width, height)),
    w = Math.max(1, Math.round(width * factor)),
    h = Math.max(1, Math.round(height * factor))
  const a = await render(r.raw, w, h)
  if (r.svg === r.raw) return r
  const fallback = { ...r, svg: r.raw, note: 'Kept unoptimised paths after visual check.' }
  try {
    const b = await render(r.svg, w, h)
    let error = 0,
      edgeChanges = 0
    for (let i = 0; i < a.length; i += 4) {
      let diff = Math.abs(a[i + 3] - b[i + 3])
      for (let j = i; j < i + 3; j++)
        diff = Math.max(diff, Math.abs(a[j] * a[i + 3] - b[j] * b[i + 3]) / 255)
      // Browser coverage changes in discrete steps along antialiased contours.
      // Reject strong, clustered, or frequent deviations even when the average is low.
      if (diff > (lossless ? 0 : 128)) return fallback
      if (diff > 64) {
        if (++edgeChanges > (w * h) / 10000) return fallback
        if (i >= 4 * w && Math.abs(a[i + 3 - w * 4] - b[i + 3 - w * 4]) > 64) return fallback
      }
      error += diff
    }
    return error > w * h * 0.16 ? fallback : r
  } catch {
    return fallback
  }
}
