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

Potrace by Peter Selinger, packaged by Thomas Steiner and contributors.
esm-potrace-wasm 0.5.1 (GPL-2.0)
https://github.com/tomayac/esm-potrace-wasm/tree/6e09291c5808435830a8d1c519057fd6bfcc2050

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
const output = 'THIRD-PARTY-NOTICES.txt'
if (process.argv.includes('--check')) {
  if (text !== read(output, 'utf8')) throw Error('Review dependencies and run npm run notices.')
} else writeFileSync(output, text)
