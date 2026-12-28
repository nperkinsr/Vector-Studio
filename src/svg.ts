export function wrap(w: number, h: number, paths: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${paths}</svg>`
}
export function validate(svg: string) {
  const path =
    /<path(?: (?:d="[\dMmLlHhVvCcSsQqTtAaZzEe+.,\s-]+"|fill="#[\da-fA-F]{6}"|opacity="(?:0?\.\d+|1)"|transform="translate\([\d., -]+\) scale\([\d., -]+\)"|fill-rule="(?:nonzero|evenodd)"))+\s*\/>/g
  if (
    !/^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" width="\d+" height="\d+" viewBox="0 0 \d+ \d+"><\/svg>$/.test(
      svg.replace(path, ''),
    ) ||
    !svg.includes('<path')
  )
    throw Error('Empty or unsupported trace. Check transparency, threshold and noise settings.')
  return svg
}
export function paint(svg: string, map: Record<string, string>) {
  return svg.replace(/fill="(#[\da-f]{6})"/gi, (m, k) =>
    /^#[\da-f]{6}$/i.test(map[k]) ? 'fill="' + map[k] + '"' : m,
  )
}
export function scale(svg: string, w: number, h: number) {
  return svg.replace(/width="\d+" height="\d+"/, `width="${w}" height="${h}"`)
}
export function palette(svg: string) {
  const m = new Map<string, number>()
  for (let [, k] of svg.matchAll(/fill="(#[\da-f]{6})"/gi)) m.set(k, (m.get(k) || 0) + 1)
  return [...m].sort((a, b) => b[1] - a[1])
}
