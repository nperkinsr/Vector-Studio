import type { Job, Settings } from './model'
export const budget = { pixels: 24000000, bytes: 40000000 }
export async function inspect(file: File) {
  const b = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  const format =
    b[0] === 137 && b[1] === 80
      ? 'PNG'
      : b[0] === 255 && b[1] === 216
        ? 'JPEG'
        : String.fromCharCode(...b.slice(8)) === 'WEBP'
          ? 'WebP'
          : ''
  if (!format) throw Error('Choose a valid PNG, JPEG or WebP file.')
  const im = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => {
    throw Error('Decoding failed. Check the image or re-save it as PNG.')
  })
  const w = im.width,
    h = im.height
  im.close()
  return { format, w, h }
}
export async function decode({ file, w, h }: Job) {
  const im = await createImageBitmap(file, {
    imageOrientation: 'from-image',
    resizeWidth: w,
    resizeHeight: h,
    resizeQuality: 'high',
  })
  const ctx = new OffscreenCanvas(w, h).getContext('2d', { colorSpace: 'srgb' })
  if (!ctx) throw Error('Canvas unavailable. Try a smaller image or newer browser.')
  ctx.drawImage(im, 0, 0, w, h)
  im.close()
  return ctx.getImageData(0, 0, w, h)
}
export function prepare({ width: w, height: h, data: d }: ImageData, s: Settings, mask = false) {
  const key = parseInt(s.key.slice(1), 16),
    n = w * h,
    limit = (s.tolerance * 2.55) ** 2 * 3
  const matches = new Uint8Array(n)
  for (let p = 0; p < n; p++) {
    const i = p * 4,
      a = d[i + 3] / 255
    if (!s.alpha) {
      for (let j = i; j < i + 3; j++) d[j] = Math.round(d[j] * a + 255 * (1 - a))
      d[i + 3] = 255
    }
    if (
      s.remove &&
      (!d[i + 3] ||
        (d[i] - (key >> 16)) ** 2 +
          (d[i + 1] - ((key >> 8) & 255)) ** 2 +
          (d[i + 2] - (key & 255)) ** 2 <=
          limit)
    )
      matches[p] = s.all ? 2 : 1
  }
  if (s.remove && !s.all) {
    const queue = new Uint32Array(n)
    let head = 0,
      end = 0
    function visit(p: number) {
      if (matches[p] === 1) {
        matches[p] = 2
        queue[end++] = p
      }
    }
    for (let x = 0; x < w; x++) {
      visit(x)
      visit(n - 1 - x)
    }
    for (let y = 0; y < h; y++) {
      visit(y * w)
      visit(y * w + w - 1)
    }
    while (head < end) {
      let p = queue[head++]
      if (p % w) visit(p - 1)
      if (p % w < w - 1) visit(p + 1)
      visit(p - w)
      visit(p + w)
    }
  }
  for (let p = 0; p < n; p++) {
    let i = p * 4
    if (matches[p] === 2) d[i + 3] = 0
    if (mask) {
      d.fill(d[i + 3], i, i + 3)
      d[i + 3] = 255
      continue
    }
    if (s.mode !== 'Colour') {
      let l = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]
      if (s.mode === 'Black & white') {
        if (l < s.threshold === s.invert) d[i + 3] = 0
        l = 0
      }
      d.fill(l, i, i + 3)
    }
  }
}

// Resolve only mixtures lying on a line between two locally solid colours.
// An isolated dot with a different hue or a third colour is left untouched.
export function resolveEdges(im: ImageData) {
  const { data: d, width: w, height: h } = im
  const pixels = new Uint32Array(d.buffer, d.byteOffset, d.length / 4)
  const solid = new Uint8Array(pixels.length)
  for (let p = w + 1; p < pixels.length - w - 1; p++) {
    const v = pixels[p]
    if (
      v >>> 24 === 255 &&
      pixels[p - 1] === v &&
      pixels[p + 1] === v &&
      pixels[p - w] === v &&
      pixels[p + w] === v
    )
      solid[p] = 1
  }
  const offsets = [
    -2,
    2,
    -2 * w,
    2 * w,
    -w - 1,
    -w + 1,
    w - 1,
    w + 1,
    -2 * w + 2,
    -2 * w - 2,
    2 * w + 2,
    2 * w - 2,
  ]
  for (let p = 2 * w + 2; p < w * (h - 2) - 2; p++) {
    if (solid[p] || d[4 * p + 3] !== 255 || p % w < 2 || p % w >= w - 2) continue
    let a = -1,
      b = -1
    for (const offset of offsets) {
      const k = p + offset
      if (!solid[k]) continue
      if (a < 0) a = k
      else if (pixels[a] !== pixels[k]) {
        b = k
        break
      }
    }
    if (b < 0 || pixels[p] === pixels[a] || pixels[p] === pixels[b]) continue
    const i = p * 4,
      x = a * 4,
      y = b * 4
    const r = d[y] - d[x],
      g = d[y + 1] - d[x + 1],
      blue = d[y + 2] - d[x + 2]
    const u = d[i] - d[x],
      v = d[i + 1] - d[x + 1],
      z = d[i + 2] - d[x + 2]
    const length = r * r + g * g + blue * blue,
      t = (u * r + v * g + z * blue) / length
    if (
      length > 1600 &&
      t >= 0 &&
      t <= 1 &&
      (u - t * r) ** 2 + (v - t * g) ** 2 + (z - t * blue) ** 2 < 6
    )
      pixels[p] = pixels[t < 0.5 ? a : b]
  }
}

// Quantisers may return a centroid a channel value away from a flat source
// colour. Recover a unique nearby solid colour, never guessing between two.
export function matchSolids(data: Uint8Array, svg: string) {
  const solids = new Set<number>()
  for (let i = 4; i < data.length - 4; i += 4) {
    if (!data[i + 3] || data[i - 1] !== 255 || data[i + 7] !== 255) continue
    if (
      data[i] === data[i - 4] &&
      data[i] === data[i + 4] &&
      data[i + 1] === data[i - 3] &&
      data[i + 1] === data[i + 5] &&
      data[i + 2] === data[i - 2] &&
      data[i + 2] === data[i + 6]
    )
      solids.add(data[i] * 65536 + data[i + 1] * 256 + data[i + 2])
    if (solids.size > 256) return svg
  }
  const mapped = new Map<string, string>()
  return svg.replace(/fill="#([0-9a-f]{6})"/gi, (tag, hex) => {
    if (mapped.has(tag)) return mapped.get(tag)!
    const k = parseInt(hex, 16)
    let color = k
    if (!solids.has(k)) {
      const matches = [...solids].filter(
        (c) =>
          Math.abs((c >> 16) - (k >> 16)) <= 2 &&
          Math.abs(((c >> 8) & 255) - ((k >> 8) & 255)) <= 2 &&
          Math.abs((c & 255) - (k & 255)) <= 2,
      )
      if (matches.length === 1) color = matches[0]
    }
    const replacement = 'fill="#' + color.toString(16).padStart(6, '0').toUpperCase() + '"'
    mapped.set(tag, replacement)
    return replacement
  })
}
