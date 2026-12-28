import { readFileSync as read } from 'node:fs'
import { unzipSync } from 'fflate'
import assert from 'node:assert/strict'
const manifest = JSON.parse(read('sources.json'))
const archive = unzipSync(read('dist/source.zip'))
assert.equal(Object.keys(archive).length, manifest.files.length)
for (const path of manifest.files) {
  assert.ok(read(path).equals(archive['Vector-Studio/' + path]), 'Missing or stale ' + path)
}
for (const [name, path] of Object.entries({
  'LICENSE.txt': 'LICENSE',
  'THIRD-PARTY-NOTICES.txt': 'THIRD-PARTY-NOTICES.txt',
  'converter/LICENSE.txt': 'CONVERTER-LICENSE',
  'converter/NOTICES.txt': 'CONVERTER-NOTICES.txt',
  'converter/vtracer.wasm': 'node_modules/@visioncortex/vtracer/pkg/vtracer_wasm_bg.wasm',
  'converter/convert.js': '.generated/convert.js',
}))
  assert.ok(read('dist/' + name).equals(read(path)), name)
const upstream = unzipSync(archive['Vector-Studio/vendor-sources.zip'], {
  filter: (file) => file.name.startsWith('potrace/'),
})
for (const name of [
  'wasm/potracelib.c',
  'wasm/trace.c',
  'wasm/potrace.h',
  'src/potrace.js',
  'src/index.d.ts',
  'package-lock.json',
  'build.sh',
  'build.ps1',
  'LICENSE',
])
  assert.ok(upstream['potrace/' + name]?.length, name)
assert.ok(
  read('node_modules/esm-potrace-wasm/dist/index.d.ts').equals(upstream['potrace/src/index.d.ts']),
)
console.log('Verified source download, converter files and licence notices.')
