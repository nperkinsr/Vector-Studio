import { readFileSync as read, existsSync, writeFileSync } from 'node:fs'
const lock = JSON.parse(read('package-lock.json'))
const manual = {
  '@visioncortex/vtracer': 'tests/VTracer-LICENSE',
  boolbase: 'tests/boolbase-LICENSE',
}
let text = `Vector Studio third-party notices
=================================

Vector Studio contributors release the application under GPL-2.0-only.
See LICENSE for the application terms and warranty disclaimer.
Third-party materials remain under their respective licences.

Potrace by Peter Selinger. Browser wrapper copyright (C) 2021 Thomas Steiner.
The wrapper source permits GPLv2 or later. This distribution uses GPLv2.
The unmodified runtime and its sources are paired in the source download.
Emscripten and C/C++ runtime notices follow the npm dependency notices.
esm-potrace-wasm 0.5.1 (GPL-2.0)
https://github.com/tomayac/esm-potrace-wasm/tree/6e09291c5808435830a8d1c519057fd6bfcc2050

The independent VTracer converter is supplied under its own terms.
See converter/LICENSE.txt and converter/NOTICES.txt for credits and terms.
VTracer browser bindings use the MIT option. The loader generator replaces
Node file access with browser asset loading and WebAssembly instantiation.
https://github.com/visioncortex/vtracer/tree/cd4519a02808ab53c61ac2da21e6e05504fdcfd8

Runtime dependency tree (including nested versions)
`
for (const [dir, entry] of Object.entries(lock.packages)) {
  if (!dir || entry.dev) continue
  const pkg = JSON.parse(read(dir + '/package.json'))
  if (pkg.version !== entry.version) throw Error('Run npm ci to restore ' + dir)
  const path =
    manual[pkg.name] ??
    ['LICENSE', 'LICENSE.md', 'LICENSE.txt'].map((name) => dir + '/' + name).find(existsSync)
  if (!path) throw Error('Missing licence for ' + dir)
  text += '\n----- ' + pkg.name + ' ' + pkg.version + ' -----\n\n' + read(path, 'utf8').trimEnd() + '\n'
}
const { unzipSync, strFromU8 } = await import('fflate')
const runtime = unzipSync(read('vendor-sources.zip'), {
  filter: (item) => item.name.startsWith('toolchain-notices/'),
})
for (const [name, bytes] of Object.entries(runtime))
  text += '\n----- ' + name + ' -----\n' + strFromU8(bytes) + '\n'
text = text.replace(/\r\n/g, '\n').replace(/[ \t]+$/gm, '').trimEnd() + '\n'
const output = 'THIRD-PARTY-NOTICES.txt'
if (process.argv.includes('--check')) {
  if (text !== read(output, 'utf8')) throw Error('Review dependencies and run npm run notices.')
} else writeFileSync(output, text)
