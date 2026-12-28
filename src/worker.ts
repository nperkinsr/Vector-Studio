import { decode, prepare } from './pixels'
import { trace } from './engine'
import type { Job } from './model'
self.onmessage = async ({ data: job }: { data: Job }) => {
  const send = (data: object) => self.postMessage({ id: job.id, ...data })
  try {
    const im = await decode(job)
    if (job.mask) {
      prepare(im, job.s, true)
      const c = new OffscreenCanvas(job.w, job.h)
      c.getContext('2d')!.putImageData(im, 0, 0)
      send({ mask: await c.convertToBlob() })
    } else send({ result: await trace(im, job.s, (stage) => send({ stage })) })
  } catch (e) {
    send({ error: e instanceof Error ? e.message : String(e) })
  }
}
