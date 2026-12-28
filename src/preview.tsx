import { useLayoutEffect, useEffect, useRef, useState, type PointerEvent } from 'react'
import {
  Columns2,
  SplitSquareHorizontal,
  Image as Picture,
  Shapes,
  Minus,
  Plus,
  Maximize,
  MousePointer2,
  Hand,
  ChevronDown,
  PanelLeft,
  SquareDashed,
} from 'lucide-react'
import { asBlob } from './output'
export function useURL(blob?: Blob | string) {
  const [url, set] = useState('')
  useLayoutEffect(() => {
    if (!blob) {
      set('')
      return
    }
    const u = URL.createObjectURL(typeof blob === 'string' ? asBlob(blob) : blob)
    set(u)
    return () => URL.revokeObjectURL(u)
  }, [blob])
  return url
}
const views = ['Split', 'Compare', 'Original', 'Vector']
const icons = [Columns2, SplitSquareHorizontal, Picture, Shapes]
type Props = {
  file: File
  rawSvg?: string
  svg: string
  w: number
  h: number
  mask?: Blob
  sample?: (color: string) => void
  sidebar: () => void
  stale: boolean
  status: string
}
export function Preview({ file, rawSvg, svg, w, h, mask, sample, sidebar, stale, status }: Props) {
  const [view, V] = useState(innerWidth < 780 ? 'Compare' : 'Split'),
    [outline, O] = useState(false),
    [bg, B] = useState(localStorage.bg || 'Grid'),
    [pan, P] = useState({ x: 0, y: 0 }),
    [z, Z] = useState(1),
    [wipe, W] = useState(50),
    [size, S] = useState([1, 1]),
    [hand, H] = useState(true)
  const source = useURL(rawSvg || file),
    vector = useURL(
      outline
        ? svg
            .replace(
              /fill="#\w+"/g,
              'fill="none" stroke="' +
                (bg === 'Black' ? 'white' : '#543add') +
                '" stroke-width="1" vector-effect="non-scaling-stroke"',
            )
            .replace(/ opacity="[^"]+"/g, '')
        : svg,
    ),
    masked = useURL(mask)
  const ref = useRef<HTMLDivElement>(null),
    pointers = useRef(new Map<number, number[]>())
  const mode = mask ? 'Mask' : sample ? 'Original' : view,
    split = mode === 'Split',
    pw = size[0] / (split ? 2 : 1),
    ph = size[1],
    fit = Math.min((pw * 0.94) / w, Math.max(50, ph - 120) / h),
    scale = z * fit
  function reset() {
    Z(1)
    P({ x: 0, y: 0 })
  }
  function zoom(next: number, x = 0, y = 0) {
    next = Math.max(0.05, Math.min(100, next))
    P({ x: x + ((pan.x - x) * next) / z, y: y + ((pan.y - y) * next) / z })
    Z(next)
  }
  useEffect(() => {
    const el = ref.current!,
      ro = new ResizeObserver(([e]) => S([e.contentRect.width, e.contentRect.height]))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    const el = ref.current!
    function wheel(e: WheelEvent) {
      e.preventDefault()
      const rect = el.getBoundingClientRect()
      zoom(
        z * Math.exp(-e.deltaY * 0.002),
        ((e.clientX - rect.left) % pw) - pw / 2,
        e.clientY - rect.top - ph / 2,
      )
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  })
  function move(e: PointerEvent) {
    const m = pointers.current,
      prev = m.get(e.pointerId)
    if (!prev) return
    const other = [...m.values()].find((a) => a !== prev)
    m.set(e.pointerId, [e.clientX, e.clientY])
    if (other)
      zoom(
        (z * Math.hypot(e.clientX - other[0], e.clientY - other[1])) /
          Math.max(1, Math.hypot(prev[0] - other[0], prev[1] - other[1])),
      )
    else if (hand && !sample) P({ x: pan.x + e.clientX - prev[0], y: pan.y + e.clientY - prev[1] })
  }
  function img(url: string, label: string) {
    return url ? (
      <img
        alt={label}
        draggable={false}
        src={url}
        style={{
          width: w * scale,
          height: h * scale,
          left: '50%',
          top: '50%',
          transform: `translate(-50%,-50%) translate(${pan.x}px,${pan.y}px)`,
        }}
        onPointerDown={(e) => {
          if (!sample || label !== 'Original') return
          const el = e.currentTarget,
            r = el.getBoundingClientRect(),
            ctx = document.createElement('canvas').getContext('2d')!
          ctx.drawImage(
            el,
            Math.floor(((e.clientX - r.left) * el.naturalWidth) / r.width),
            Math.floor(((e.clientY - r.top) * el.naturalHeight) / r.height),
            1,
            1,
            0,
            0,
            1,
            1,
          )
          sample(
            '#' +
              [...ctx.getImageData(0, 0, 1, 1).data]
                .slice(0, 3)
                .map((n) => n.toString(16).padStart(2, '0'))
                .join(''),
          )
        }}
      />
    ) : null
  }
  const badge = (name: string, right = false) => (
    <span className={'badge ' + (right ? 'right' : '')}>{name}</span>
  )
  const original = rawSvg ? 'Unoptimised' : 'Original'
  const v = rawSvg ? 'Optimised' : outline ? 'Outline' : stale ? 'Vector · Outdated' : 'Vector'
  return (
    <>
      <div className="viewbar">
        <button title="Toggle settings" onClick={sidebar}>
          <PanelLeft />
        </button>
        <div className="segment">
          {views.map((name, i) => {
            const Icon = icons[i]
            return (
              <button
                key={name}
                title={name}
                aria-pressed={mode === name}
                disabled={!!mask || !!sample}
                onClick={() => {
                  V(name)
                  reset()
                }}
              >
                <Icon />
                <span>
                  {name === 'Original' ? original : rawSvg && name === 'Vector' ? 'Optimised' : name}
                </span>
              </button>
            )
          })}
        </div>
        <div className="tools">
          <button
            title="Outline view"
            disabled={mode === 'Original' || !!mask || !!rawSvg}
            aria-pressed={outline}
            onClick={() => O(!outline)}
          >
            <SquareDashed />
            <span>Outline</span>
          </button>
          <label className="bgpick" title="Preview background">
            <i className={bg} />
            <ChevronDown />
            <select
              aria-label="Preview background"
              value={bg}
              onChange={(e) => {
                B(e.target.value)
                localStorage.bg = e.target.value
              }}
            >
              {['Grid', 'White', 'Black', 'Grey'].map((b) => (
                <option key={b}>{b}</option>
              ))}
            </select>
          </label>
        </div>
      </div>
      <div
        ref={ref}
        className={'stage ' + bg}
        style={{ cursor: sample ? 'crosshair' : hand ? 'grab' : 'zoom-in' }}
        onPointerDown={(e) => {
          if (sample) return
          e.currentTarget.setPointerCapture(e.pointerId)
          pointers.current.set(e.pointerId, [e.clientX, e.clientY])
          if (!hand && !sample) zoom(z * (e.altKey ? 0.8 : 1.25))
        }}
        onPointerMove={move}
        onLostPointerCapture={(e) => pointers.current.delete(e.pointerId)}
      >
        {mode === 'Mask' ? (
          <div className="pane">
            {img(masked, 'Mask')}
            {badge('Mask · white is kept')}
          </div>
        ) : mode === 'Compare' ? (
          <>
            <div className="pane">
              {img(vector, 'Vector')}
              {badge(v, true)}
            </div>
            <div className={'pane wipe ' + bg} style={{ clipPath: `inset(0 ${100 - wipe}% 0 0)` }}>
              {img(source, 'Original')}
              {badge(original)}
            </div>
            <div
              className="divider"
              style={{ left: wipe + '%' }}
              onPointerDown={(e) => {
                e.stopPropagation()
                e.currentTarget.setPointerCapture(e.pointerId)
              }}
              onPointerMove={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  const rect = ref.current!.getBoundingClientRect()
                  W(Math.max(0, Math.min(100, ((e.clientX - rect.left) * 100) / rect.width)))
                }
              }}
            >
              <span>‹ ›</span>
            </div>
            <input
              type="range"
              className="wipecontrol"
              value={wipe}
              onPointerDown={(e) => e.stopPropagation()}
              onChange={(e) => W(+e.target.value)}
              aria-label="Comparison position"
            />
          </>
        ) : (
          <>
            {mode !== 'Vector' && (
              <div className="pane">
                {img(source, 'Original')}
                {badge(original)}
              </div>
            )}
            {mode !== 'Original' && (
              <div className="pane">
                {img(vector, 'Vector')}
                {badge(v)}
              </div>
            )}
          </>
        )}
        {!vector && mode !== 'Original' && !mask && (
          <div className="emptyvector" style={{ left: split ? '75%' : '50%' }}>
            {status || 'Trace image to preview'}
          </div>
        )}
        <div className="zoom" onPointerDown={(e) => e.stopPropagation()}>
          <button
            aria-pressed={hand}
            onClick={() => H(!hand)}
            title={hand ? 'Switch to click zoom' : 'Switch to pan'}
          >
            {hand ? <Hand /> : <MousePointer2 />}
          </button>
          <em />
          <button title="Zoom out" onClick={() => zoom(z / 1.25)}>
            <Minus />
          </button>
          <button
            className="percent"
            title="Actual size"
            onClick={() => {
              Z(1 / fit)
              P({ x: 0, y: 0 })
            }}
          >
            {Math.round(scale * 100)}%
          </button>
          <button title="Zoom in" onClick={() => zoom(z * 1.25)}>
            <Plus />
          </button>
          <em />
          <button title="Fit to view" onClick={reset}>
            <Maximize />
          </button>
        </div>
      </div>
    </>
  )
}
