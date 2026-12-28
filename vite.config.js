import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'

// Do not copy arbitrary files from the developer's public folder into a build.
const files = {
  'source.zip': '.generated/source.zip',
  'converter/convert.js': '.generated/convert.js',
  'converter/vtracer.wasm': '.generated/vtracer.wasm',
  'converter/LICENSE.txt': 'CONVERTER-LICENSE',
  'converter/NOTICES.txt': 'CONVERTER-NOTICES.txt',
  'LICENSE.txt': 'LICENSE',
  'THIRD-PARTY-NOTICES.txt': 'THIRD-PARTY-NOTICES.txt',
  ...Object.fromEntries(
    ['summit', 'bloom', 'orbit'].map((name) => [
      'samples/' + name + '.png',
      'public/samples/' + name + '.png',
    ]),
  ),
}
export default defineConfig({
  base: './',
  publicDir: false,
  worker: { format: 'es' },
  build: { target: 'es2022' },
  plugins: [
    {
      name: 'vector-studio-static-files',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const name = req.url?.split('?')[0].slice(1)
          if (!Object.hasOwn(files, name)) return next()
          res.setHeader(
            'Content-Type',
            {
              png: 'image/png',
              js: 'text/javascript',
              wasm: 'application/wasm',
              zip: 'application/zip',
            }[name.split('.').pop()] || 'text/plain; charset=utf-8',
          )
          res.end(readFileSync(files[name]))
        })
      },
      generateBundle() {
        for (const [fileName, path] of Object.entries(files))
          this.emitFile({ type: 'asset', fileName, source: readFileSync(path) })
      },
    },
  ],
})
