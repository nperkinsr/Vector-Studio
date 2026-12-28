import type { Settings } from './model'

type RGB = [number, number, number]
function distance(a: RGB, b: RGB) {
  return (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2
}
const hex = (rgb: RGB) => '#' + rgb.map((x) => x.toString(16).padStart(2, '0')).join('')

// Learn the palette from locally consistent interiors. Blends on boundaries
// shouldn't compete with small, intentional regions for a palette slot.
export function classify({ width: w, height: h, data: d }: ImageData, limit: number) {
  const n = w * h,
    counts = new Map<number, number>()
  const rgb = (p: number): RGB => [d[p * 4], d[p * 4 + 1], d[p * 4 + 2]]
  const visible = (p: number) => d[p * 4 + 3] >= 128
  let total = 0,
    partial = 0,
    interior = 0
  const key = ([r, g, b]: RGB) => (r >> 3) * 1024 + (g >> 3) * 32 + (b >> 3)
  for (let p = 0; p < n; p++) {
    // A translucent interior needs the ordinary opacity-aware pipeline.
    const alpha = d[p * 4 + 3]
    if (
      alpha > 0 &&
      alpha < 255 &&
      p % w > 0 &&
      p % w < w - 1 &&
      [-1, 1, -w, w].every((k) => d[(p + k) * 4 + 3] === alpha)
    )
      return
    if (!visible(p)) continue
    total++
    if (d[p * 4 + 3] < 248) partial++
    const c = rgb(p)
    if (p % w === 0 || p % w === w - 1 || p < w || p >= n - w) continue
    if (![-1, 1, -w, w].every((k) => visible(p + k) && distance(c, rgb(p + k)) <= 22 ** 2)) continue
    const k = key(c)
    counts.set(k, (counts.get(k) || 0) + 1)
    interior++
  }
  if (!total || partial > total * 0.02 || interior < total * 0.55) return
  const bins = [...counts].sort((a, b) => b[1] - a[1])
  const colors: RGB[] = []
  for (const [bin, count] of bins) {
    const c: RGB = [(bin >> 10) * 8 + 4, ((bin >> 5) & 31) * 8 + 4, (bin & 31) * 8 + 4]
    if (count < Math.max(3, interior * 0.0001)) break
    if (colors.every((prev) => distance(prev, c) > 18 ** 2)) colors.push(c)
    if (colors.length === limit) break
  }
  if (colors.length < 2) return
  const labels = new Uint8Array(n),
    reliable = new Uint8Array(n)
  function nearest(p: number, allowed = 0xffff) {
    const c = rgb(p)
    let best = Infinity,
      index = 0
    for (let k = 0; k < colors.length; k++) {
      if (!(allowed & (1 << k))) continue
      const error = distance(c, colors[k])
      if (error < best) {
        best = error
        index = k
      }
    }
    labels[p] = index + 1
    return best
  }
  // Refine each bin around the actual pixel values, excluding mixed colours.
  const sums = colors.map(() => [0, 0, 0, 0])
  for (let p = 0; p < n; p++) {
    if (!visible(p) || nearest(p) > 13 ** 2) continue
    const row = sums[labels[p] - 1]
    for (let j = 0; j < 3; j++) row[j] += d[p * 4 + j]
    row[3]++
  }
  sums.forEach((row, k) => {
    if (row[3]) colors[k] = [0, 1, 2].map((j) => Math.round(row[j] / row[3])) as RGB
  })
  let good = 0
  for (let p = 0; p < n; p++)
    if (visible(p)) {
      const error = nearest(p)
      if (error <= 15 ** 2) good++
      if (error <= 11 ** 2) reliable[p] = labels[p]
    }
  // Reassign uncertain pixels only to colours with nearby support, so a
  // yellow/black blend cannot introduce a brown or orange border.
  const votes = new Uint8Array(colors.length + 1)
  for (let p = 0; p < n; p++) {
    if (!labels[p]) continue
    const label = labels[p]
    if (
      reliable[p] &&
      ((p % w > 0 && reliable[p - 1] === label) ||
        (p % w < w - 1 && reliable[p + 1] === label) ||
        reliable[p - w] === label ||
        reliable[p + w] === label)
    )
      continue
    votes.fill(0)
    const x = p % w
    let allowed = 0
    for (let y = -4; y <= 4; y++)
      for (let dx = Math.max(-x, -4); dx <= Math.min(w - 1 - x, 4); dx++) {
        const k = reliable[p + y * w + dx]
        if (k && ++votes[k] >= 4) allowed |= 1 << (k - 1)
      }
    if (allowed) nearest(p, allowed)
  }
  return { colors, labels, coverage: good / total }
}

export async function flatPaths(image: ImageData, s: Settings) {
  const { width: w, height: h, data: d } = image
  const result = classify(image, s.colors)
  if (!result || result.coverage < (s.flat ? 0.75 : 0.94)) return
  const { colors, labels } = result
  const { potrace, init } = await import('esm-potrace-wasm')
  await init()
  let paths = ''
  const n = w * h
  // Stacked silhouettes keep the background under the foreground. Include
  // later neighbouring regions underneath their shared edge to avoid cracks.
  const mask = new Uint8ClampedArray(d.length)
  const areas = colors.map((_, k) => ({ id: k + 1, count: 0 }))
  for (const v of labels) if (v) areas[v - 1].count++
  areas.sort((a, b) => b.count - a.count)
  const order = new Uint8Array(colors.length + 1)
  areas.forEach(({ id }, i) => (order[id] = i + 1))
  const queue = new Uint32Array(n)
  for (const [index, { id, count }] of areas.entries()) {
    if (!count) continue
    mask.fill(255)
    let end = 0
    function include(p: number) {
      if (!labels[p] || order[labels[p]] <= index || !mask[4 * p]) return
      mask[4 * p] = mask[4 * p + 1] = mask[4 * p + 2] = 0
      queue[end++] = p
    }
    for (let p = 0; p < n; p++) if (labels[p] === id) include(p)
    for (let i = 0; i < end; i++) {
      const p = queue[i]
      if (p % w) include(p - 1)
      if (p % w < w - 1) include(p + 1)
      include(p - w)
      include(p + w)
    }
    const svg = await potrace(new ImageData(mask, w, h), {
      extractcolors: false,
      turdsize: Math.round(s.noise ** 2 / 100),
      alphamax: Math.min(1.33, 1.05 + s.smoothing * 0.006 - s.corners * 0.004),
      opttolerance: 0.04 + (100 - s.precision) * 0.013,
    })
    for (const [, p] of svg.matchAll(/<path d="([^"]+)"/g))
      paths +=
        '<path fill="' +
        hex(colors[id - 1]) +
        '" transform="translate(0,' +
        h +
        ') scale(0.1,-0.1)" d="' +
        p +
        '"/>'
  }
  return paths
}
