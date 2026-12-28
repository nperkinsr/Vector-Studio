// The standalone converter accepts ordinary PNG files and returns SVG files.
// It has its own global scope and never loads application or Potrace modules.
export async function convert(data: Uint8Array, w: number, h: number, options: object) {
  const canvas = new OffscreenCanvas(w, h)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw Error('Canvas unavailable.')
  ctx.putImageData(new ImageData(new Uint8ClampedArray(data.buffer as ArrayBuffer), w, h), 0, 0)
  const file = await canvas.convertToBlob({ type: 'image/png' })
  canvas.width = canvas.height = 1
  const endpoint = new URL('../converter/convert.js', self.location.href)
  const process = new Worker(endpoint, { type: 'module' })
  try {
    const result = await new Promise<Blob>((resolve, reject) => {
      process.onmessage = ({ data }) => resolve(data)
      process.onerror = () => reject(Error('Could not start the colour converter.'))
      process.onmessageerror = () => reject(Error('Unreadable converter output.'))
      process.postMessage(JSON.stringify(options))
      process.postMessage(file)
    })
    const text = await result.text()
    if (result.type !== 'image/svg+xml') throw Error(text)
    return text
  } finally {
    process.terminate()
  }
}
