// SPDX-License-Identifier: MIT
// Copyright © 2026 Vector Studio contributors. See CONVERTER-LICENSE.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs'
const root = 'node_modules/@visioncortex/vtracer/pkg/'
const glue = readFileSync(root + 'vtracer_wasm.js', 'utf8')
if (!glue.includes('const wasmPath') || !glue.includes('function vectorize_bytes'))
  throw Error('Review VTracer binding')
mkdirSync('.generated', { recursive: true })
copyFileSync(root + 'vtracer_wasm_bg.wasm', '.generated/vtracer.wasm')
writeFileSync(
  '.generated/convert.js',
  `// Standalone image-to-SVG utility. MIT. See LICENSE.txt and NOTICES.txt.
// VTracer 1.1.0, Copyright (c) 2024 TSANG, Hao Fung.
// Modified 2026-12-28 by Vector Studio contributors to load in a worker and exchange files.
` +
    glue.split('const wasmPath')[0].replace(/^exports\..*$/gm, '') +
    `
let wasm
async function loadWasm(){
const bytes = await (await fetch(new URL('./vtracer.wasm', self.location.href))).arrayBuffer()
wasm = (await WebAssembly.instantiate(bytes, __wbg_get_imports())).instance.exports
wasm.__wbindgen_start()
}
let options = {}
self.onmessage = async ({data:file}) => {
  try {
    if (typeof file === 'string') {
      options = JSON.parse(file)
      return
    }
    await loadWasm()
    const svg = vectorize_bytes(new Uint8Array(await file.arrayBuffer()), options)
    self.postMessage(new Blob([svg], {type:'image/svg+xml'}))
  } catch (e) {
    self.postMessage(new Blob([String(e)], {type:'text/plain'}))
  }
}
`,
)
