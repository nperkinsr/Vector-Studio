import { readFileSync, writeFileSync } from 'node:fs'
const glue = readFileSync('node_modules/@visioncortex/vtracer/pkg/vtracer_wasm.js', 'utf8')
if (!glue.includes('const wasmPath')) throw Error('Review VTracer binding')
writeFileSync(
  'src/binding.js',
  `// Generated from @visioncortex/vtracer 1.1.0, Vision Cortex, MIT. Browser loader adapted for Vector Studio.
import url from '@visioncortex/vtracer/pkg/vtracer_wasm_bg.wasm?url'
` +
    glue.split('const wasmPath')[0].replace(/^exports\..*$/gm, '') +
    `
let wasm
export async function convert(data,w,h,options){
 if(!wasm){
 const bytes=await (await fetch(url)).arrayBuffer()
 wasm=(await WebAssembly.instantiate(bytes,__wbg_get_imports())).instance.exports
 wasm.__wbindgen_start()
 }
 return vectorize_rgba(data,w,h,options)
}
`,
)
