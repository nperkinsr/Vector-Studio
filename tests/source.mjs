import { createHash } from 'node:crypto'
import { readFileSync as read, writeFileSync, lstatSync, readdirSync } from 'node:fs'
import { zipSync } from 'fflate'
const manifest = JSON.parse(read('sources.json'))
for (const [file, expected] of Object.entries(manifest.reviewed)) {
  const digest = createHash('sha256').update(read(file)).digest('hex')
  if (digest !== expected) throw Error('Source review required for ' + file + '. See SOURCE.md.')
}
const archive = {}
const names = new Set(manifest.files)
for (const name of readdirSync('src')) {
  if (/\.[cm]?[jt]sx?$/.test(name) && !names.has('src/' + name))
    throw Error('Missing source file in sources.json: ' + name)
}
for (const name of names) {
  if (
    !/^[a-zA-Z0-9._-]+(?:\/[a-zA-Z0-9._-]+)?$/.test(name) ||
    name.includes('..') ||
    !lstatSync(name).isFile() ||
    /\.(png|webp|jpe?g|svg|gif|psd|ai|pdf|wasm|env)$/i.test(name)
  )
    throw Error('Unexpected public path ' + name)
  const data = read(name)
  archive['Vector-Studio/' + name] = [
    data,
    { level: name.endsWith('.zip') ? 0 : 6, mtime: new Date(2026, 0, 1) },
  ]
}
writeFileSync('.generated/source.zip', zipSync(archive))
