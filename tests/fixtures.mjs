import { createCanvas, Path2D } from '@napi-rs/canvas'
import { mkdirSync, writeFileSync as save } from 'node:fs'
mkdirSync('public/samples', { recursive: true })
mkdirSync('tests/fixtures', { recursive: true })
let c = createCanvas(960, 960),
  g = c.getContext('2d')
g.scale(2, 2)
const fill = (color, d) => {
    g.fillStyle = color
    g.fill(new Path2D(d))
  },
  circle = (x, y, r, k) => {
    g.beginPath()
    g.arc(x, y, r, 0, Math.PI * 2)
    g.fillStyle = k
    g.fill()
  },
  out = (n) => {
    save(
      (['summit', 'bloom', 'orbit'].includes(n) ? 'public/samples/' : 'tests/fixtures/') + n + '.png',
      c.toBuffer('image/png'),
    )
    g.clearRect(0, 0, 480, 480)
  }
g.save()
circle(240, 240, 217, '#ffb553')
g.clip()
circle(305, 167, 87, '#ff5028')
let ink = '#111f41',
  blue = '#265dec',
  snow = '#fff8e4'
for (let [x, y, w] of [
  [60, 146, 101],
  [40, 159, 165],
  [298, 196, 160],
  [354, 184, 80],
  [80, 116, 43],
]) {
  g.fillStyle = snow
  g.beginPath()
  g.roundRect(x, y, w, 7, 5)
  g.fill()
}
fill(blue, 'M0 318L93 217 126 237 218 112 243 105 273 140 289 147 362 242 408 215 480 290V480H0Z')
fill(
  snow,
  'M111 257L218 112 243 105 273 140 289 147 355 234 286 183 309 236 248 163 253 191 235 151 184 238 202 175Z',
)
fill(
  ink,
  'M0 267L94 219 68 259 99 241 129 263 192 207 161 256 238 158 218 222 243 201 212 269 268 230 280 241 316 223 371 265 409 217 480 257V480H0Z',
)
fill('#40c5d5', 'M0 305Q138 277 303 297T490 286V480H0Z')
for (let i = 0; i < 20; i++)
  fill(
    i % 2 ? blue : snow,
    `M${100 + ((i * 79) % 220)} ${307 + i * 6}h${12 + ((i * 53) % 65)}l-9 3h-68Z`,
  )
fill('#1754bd', 'M0 287L0 222 44 260 107 270 177 296 0 310ZM480 290V201L423 264 376 263 290 299Z')
for (let i = 0; i < 16; i++) {
  let x = 94 + i * 9,
    y = 288 + 8 * Math.sin(i * 0.12)
  fill('#1754bd', `M${x} ${y}l5 -${6 + (i % 5) * 2} 5 ${7 + (i % 5) * 2}Z`)
}
for (let i = 0; i < 4; i++) {
  g.save()
  g.translate(116 + 19 * i, 93 + Math.cos(i * 2) * 14)
  g.rotate(-0.27)
  fill(ink, 'M-12 -4Q-4 -5 0 0Q4 -6 13 -4Q6 -4 0 4Q-4 -2 -12 -4')
  g.restore()
}
fill(
  ink,
  'M0 255Q106 306 205 330L157 339Q265 360 295 386L246 396L410 446L480 410V480H0Z M480 260L298 317 349 324 268 341 378 356 313 389 480 432V260Z',
)
for (let i = 0; i < 23; i++) {
  g.save()
  g.translate(i < 12 ? 40 + i * 12 : 312 + (i - 12) * 12, i < 12 ? 297 + i * 3 : 320 - (i - 12) * 3)
  let h = 0.32 + Math.abs(i - 11) * 0.082 + Math.sin(i * 15) * 0.15
  g.scale(h, h)
  fill(
    ink,
    'M0 -88L8 -59 5 -61 14 -42 8 -45 18 -25 10 -28 23 -6 2 -12 2 10H-2V-12L-21 -6 -11 -27 -17 -24 -8 -44 -14 -42 -5 -60 -8 -58Z',
  )
  g.restore()
}
g.restore()
save('tests/fixtures/noise.jpg', c.toBuffer('image/jpeg', 66))
out('summit')
for (let i = 0; i < 3; i++) {
  g.save()
  g.translate(240, 240)
  g.rotate((i * Math.PI) / 3)
  g.beginPath()
  g.ellipse(0, 0, 221, 90, 0, 0, 7)
  g.strokeStyle = blue
  g.lineWidth = 28
  g.stroke()
  g.restore()
}
circle(240, 240, 44, blue)
out('orbit')
for (let line of [true, false]) {
  g.lineCap = 'round'
  g.lineJoin = 'round'
  g.strokeStyle = '#151619'
  function leaf(d, k, w = 2) {
    let p = new Path2D(d)
    g.fillStyle = line ? 'white' : k
    g.fill(p)
    g.lineWidth = w
    g.stroke(p)
  }
  leaf('M220 449Q239 359 208 193L215 190Q246 342 227 450Z', '#068564')
  for (let i = 0; i < 4; i++) {
    g.save()
    g.translate(229, 428 - i * 38)
    g.scale(i % 2 ? -1 : 1, 1)
    g.rotate(i * 0.09)
    leaf('M0 0C18 -92 98 -109 165 -116C120 -78 131 -18 0 0Z', '#07865d')
    for (let j = 1; j < 11; j++) {
      g.beginPath()
      g.moveTo(12, -10)
      g.quadraticCurveTo(69, -49, 55 + j * 9, -99 + j * 3)
      g.lineWidth = 0.85
      g.stroke()
    }
    g.restore()
  }
  g.save()
  g.translate(209, 157)
  for (let i = 0; i < 11; i++) {
    g.rotate(0.571)
    g.save()
    g.scale(1, 0.9 + 0.14 * Math.sin(i * 7))
    leaf(
      'M-8 0C-27 -25 -67 -99 -20 -121C-3 -136 7 -115 19 -121C60 -112 35 -40 9 0Z',
      i % 3 ? '#ff5738' : '#ff8238',
    )
    leaf('M0 -18Q-16 -57 -9 -81Q-12 -60 0 -18Z', ink, 1)
    g.restore()
  }
  circle(0, 0, 48, '#161716')
  for (let i = 1; i < 76; i++)
    circle(
      Math.cos(i * 2.4) * Math.sqrt(i) * 5,
      Math.sin(i * 2.4) * Math.sqrt(i) * 5,
      2.4,
      line ? 'white' : '#ffc534',
    )
  g.restore()
  out(line ? 'thin' : 'bloom')
}
fill(ink, 'M40 435L210 31 246 276 427 101 388 412Z')
out('sharp')
let gradient = g.createLinearGradient(0, 0, 480, 240)
gradient.addColorStop(0, blue)
gradient.addColorStop(1, '#f62972')
circle(240, 240, 210, gradient)
g.globalAlpha = 0.4
for (let i = 0; i < 1800; i++)
  circle(240 + 190 * Math.sin(i * 7), 240 + 185 * Math.cos(i), (i % 4) + 1, snow)
out('texture')
let big = createCanvas(5000, 3500)
big.getContext('2d').fillRect(90, 80, 4800, 3200)
save('tests/fixtures/large.png', big.toBuffer('image/png'))
save('tests/fixtures/broken.png', 'invalid')
g.globalAlpha = 1
circle(180, 240, 142, '#1045fe')
g.globalCompositeOperation = 'destination-out'
circle(180, 240, 88, '#000')
g.globalCompositeOperation = 'source-over'
circle(180, 240, 12, '#ffc752')
g.globalAlpha = 0.5
circle(405, 210, 47, '#eb4339')
out('rings')
save(
  'tests/fixtures/rings.webp',
  await (async () => {
    const { loadImage } = await import('@napi-rs/canvas')
    g.globalAlpha = 1
    g.drawImage(await loadImage('tests/fixtures/rings.png'), 0, 0, 480, 480)
    return c.toBuffer('image/webp', 95)
  })(),
)
