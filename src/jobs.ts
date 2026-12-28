import type { Job, Result } from './model'
import { check } from './output'
export class Runner {
  private worker?: Worker
  private serial = 0
  cancel() {
    this.serial++
    this.worker?.terminate()
    this.worker = undefined
  }
  start(
    input: Omit<Job, 'id'>,
    stage: (msg: string) => void,
    done: (r: Result | Blob) => void,
    fail: (message: string) => void,
  ) {
    this.cancel()
    const id = this.serial
    const error = (msg: string) => {
      if (this.serial === id) {
        this.cancel()
        fail(msg + ' Try a smaller image or fewer colours.')
      }
    }
    try {
      const worker = (this.worker = new Worker(new URL('./worker.ts', import.meta.url), {
        type: 'module',
      }))
      worker.onerror = (e) => error(e.message || 'Worker unavailable.')
      worker.onmessageerror = () => error('Unable to read worker response.')
      worker.onmessage = async ({ data }) => {
        if (id !== this.serial || data.id !== id) return
        if (data.stage) return stage(data.stage)
        if (data.error) return error(data.error)
        worker.terminate()
        try {
          if (!data.mask) stage('Checking output')
          const result =
            data.mask || (await check(data.result, input.w, input.h, input.s.level === 'Lossless'))
          if (this.serial === id) done(result)
        } catch {
          error('Could not render SVG.')
        }
      }
      worker.postMessage({ ...input, id })
    } catch {
      error('Worker could not start.')
    }
  }
}
