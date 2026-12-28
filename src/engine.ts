import { options, type Settings, type Result } from './model'
import { wrap, validate } from './svg'
import { prepare, resolveEdges, matchSolids } from './pixels'
export type Engine = (image: ImageData, s: Settings, stage: (msg: string) => void) => Promise<Result>
export const trace: Engine = async (image, s, stage) => {
  const start = performance.now(),
    { width: w, height: h, data: d } = image
  prepare(image, s)
  let paths = ''
  if (!s.auto && s.mode === 'Colour' && s.style === 'Curves' && s.colors <= 16) {
    stage('Separating flat colours')
    paths = (await (await import('./flat')).flatPaths(image, s)) || ''
  }
  if (!paths) {
    if (!s.auto && s.mode === 'Colour' && s.style !== 'Pixel edges') resolveEdges(image)
    // Keep uniform translucent interiors. Let the fitted silhouette antialias boundary pixels.
    const bands = new Set<number>()
    const histogram = new Uint32Array(256)
    for (let i = 3; i < d.length; i += 4) histogram[d[i]]++
    const stable = new Set(
      Array.from(histogram.keys()).filter(
        (a) => a > 0 && a < 255 && histogram[a] >= Math.max(8, w * h * 0.001),
      ),
    )
    const exactAlpha = stable.size <= 8
    for (let i = 3; i < d.length; i += 4) {
      let a = d[i]
      if (
        a &&
        a < 255 &&
        !stable.has(a) &&
        d[i + 4] !== a &&
        d[i - 4] !== a &&
        d[i + w * 4] !== a &&
        d[i - w * 4] !== a
      )
        a = a < 128 ? 0 : 255
      if (a > 0 && a < 255 && !(exactAlpha && stable.has(a)))
        a = Math.min(255, Math.max(16, Math.round(a / 32) * 32))
      if (a) bands.add(a)
      d[i] = a
    }
    stage('Tracing paths')

    for (const alpha of bands) {
      const data = new Uint8Array(d)
      for (let i = 3; i < data.length; i += 4) data[i] = d[i] === alpha ? 255 : 0
      const opacity = alpha === 255 ? '' : ` opacity="${+(alpha / 255).toFixed(4)}"`
      if (s.mode === 'Black & white' && s.style === 'Curves') {
        const { potrace, init } = await import('esm-potrace-wasm')
        await init()
        for (let i = 0; i < data.length; i += 4) {
          data.fill(255 - data[i + 3], i, i + 3)
          data[i + 3] = 255
        }
        const svg = await potrace(new ImageData(new Uint8ClampedArray(data.buffer), w, h), {
          extractcolors: false,
          turdsize: Math.round(s.noise ** 2 / 100),
          alphamax: Math.min(1.33, 0.95 + s.smoothing * 0.006 - s.corners * 0.004),
          opttolerance: 0.04 + (100 - s.precision) * 0.013,
        })
        for (const [, p] of svg.matchAll(/<path d="([^"]+)"/g))
          paths += `<path fill="#000000"${opacity} transform="translate(0,${h}) scale(0.1,-0.1)" d="${p}"/>`
      } else {
        const { convert } = await import('./binding.js')
        const svg = matchSolids(data, await convert(data, w, h, options(s)))
        paths += svg
          .slice(svg.indexOf('>', svg.indexOf('<svg')) + 1, svg.indexOf('</svg>'))
          .trim()
          .replace(/\n/g, '')
          .replace(/<path/g, '<path' + opacity)
      }
    }
  }
  const raw = validate(wrap(w, h, paths))
  let svg = raw,
    note = ''
  if (s.level !== 'Off') {
    stage('Optimising SVG')
    const { optimize } = await import('svgo/browser')
    const digits = s.level === 'Maximum' ? 1 : 2
    // Remove exact adjacent duplicate geometry only when the rendered check also agrees.
    const compact = raw.replace(/(<path [^>]+\/>)(?:\1)+/g, '$1')
    const output = optimize(compact, {
      plugins: [
        {
          name: 'convertPathData',
          params: {
            floatPrecision: s.level === 'Lossless' ? 8 : digits,
            applyTransforms: false,
            straightCurves: s.level !== 'Lossless',
            makeArcs: { threshold: 0, tolerance: 0 },
            convertToQ: false,
            removeUseless: true,
          },
        },
        {
          name: 'mergePaths',
          params: { force: false, floatPrecision: s.level === 'Lossless' ? 8 : digits },
        },
      ],
    })
    try {
      if (output.data.length < raw.length) svg = validate(output.data)
    } catch {
      note = 'Kept original geometry after validation.'
    }
  }
  return { svg, raw, ms: performance.now() - start, note }
}
