export const standard = {
  mode: 'Colour',
  flat: false,
  precision: 95,
  smoothing: 20,
  corners: 90,
  noise: 0,
  colors: 64,
  auto: false,
  threshold: 128,
  invert: false,
  alpha: true,
  remove: false,
  key: '#ffffff',
  all: false,
  tolerance: 10,
  style: 'Curves',
  level: 'Lossless',
}
export type Settings = typeof standard
export const presets: Record<string, Settings> = {
  'Digital illustration': standard,
  'Flat illustration': {
    ...standard,
    flat: true,
    colors: 6,
    precision: 91,
    smoothing: 48,
    corners: 62,
    noise: 16,
  },
  Logo: { ...standard, colors: 12, corners: 100, smoothing: 30 },
  'Line art': { ...standard, mode: 'Black & white', precision: 99 },
  'High detail': { ...standard, precision: 100, corners: 98, auto: true, smoothing: 5 },
  'Simplified vector': {
    ...standard,
    precision: 55,
    colors: 8,
    corners: 42,
    noise: 30,
    smoothing: 65,
    level: 'Balanced',
  },
}
export function options(s: Settings) {
  return {
    mode: s.style === 'Curves' ? 'spline' : s.style === 'Polygons' ? 'polygon' : 'pixel',
    filterSpeckle: Math.ceil(s.noise / 10),
    colorPrecision: 8,
    layerDifference: s.auto ? 1 : Math.round(4 + (100 - s.precision) * 0.4),
    cornerThreshold: Math.round(150 - s.corners * 1.1),
    lengthThreshold: 3 + s.smoothing * 0.06,
    spliceThreshold: 20 + s.smoothing,
    maxIterations: 10,
    pathPrecision: s.precision > 98 ? 4 : s.precision > 90 ? 3 : 2,
    ...(s.precision < 90 ? { simplify: (100 - s.precision) / 36 } : {}),
    ...(!s.auto && { maxColors: s.colors }),
  } as import('@visioncortex/vtracer').Options
}
export function filename(base: string, used = new Set<string>()) {
  let name =
    base
      .replace(/[\\/:*?"<>|\x00-\x1f]/g, '-')
      .replace(/\.svg$/i, '')
      .trim() || 'vector'
  let f = name + '.svg',
    i = 2
  while (used.has(f.toLowerCase())) f = name + '-' + i++ + '.svg'
  used.add(f.toLowerCase())
  return f
}
export type Result = { raw: string; svg: string; ms: number; note: string }
export type Job = { id: number; file: File; s: Settings; w: number; h: number; mask?: boolean }
