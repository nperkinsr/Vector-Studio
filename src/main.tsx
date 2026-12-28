import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Plus,
  Download,
  Upload,
  X,
  FileImage,
  FolderPlus,
  PenTool,
  Archive,
  LoaderCircle,
  RotateCcw,
  ShieldCheck,
  ArrowRight,
  Settings2,
  ImagePlus,
} from 'lucide-react'
import { standard, presets, filename, type Result, type Settings } from './model'
import { inspect, budget } from './pixels'
import { paint, scale, palette, validate } from './svg'
import { bytes, delta, download, asBlob, zip } from './output'
import { Runner } from './jobs'
import { Preview, useURL } from './preview'
import { SettingsPanel, Section, Colours, Toggle, type Paint } from './settings'
import '../styles.css'

type Config = { s: Settings; preset: string; base: string }
type Item = {
  id: number
  file: File
  name: string
  w: number
  h: number
  format: string
  status: string
  error?: string
  oversize?: boolean
  result?: Result
  signature?: string
  config?: Config
  history: Paint[]
  at: number
  raw: boolean
  sample?: boolean
  width: number
}
let serial = 0
const defaultConfig = { s: standard, preset: 'Digital illustration', base: 'Digital illustration' }
const output = (item: Item, raw = item.raw, width = item.width) =>
  item.result
    ? scale(
        paint(raw ? item.result.raw : item.result.svg, item.history[item.at]),
        width,
        Math.max(1, Math.round((item.h * width) / item.w)),
      )
    : ''
const signature = (s: Settings) => JSON.stringify(s)
function FileRow({
  item,
  selected,
  select,
  remove,
  many,
}: {
  item: Item
  selected: boolean
  select: () => void
  remove: () => void
  many: boolean
}) {
  const url = useURL(item.file)
  return (
    <div className={'file ' + (selected && many ? 'selected' : '')}>
      <button onClick={select} title={item.file.name}>
        {item.w ? <img src={url || undefined} alt="" /> : <FileImage />}
        <div>
          <b>{item.file.name}</b>
          <small>
            {item.w
              ? item.w + ' × ' + item.h + ' · ' + item.format + ' · ' + bytes(item.file.size)
              : 'Invalid image'}
            {many ? ' · ' + item.status : ''}
          </small>
        </div>
      </button>
      <button title="Remove image" onClick={remove}>
        <X />
      </button>
    </div>
  )
}
function Export({
  item,
  save,
  close,
}: {
  item: Item
  save: (a: Partial<Item>) => void
  close: () => void
}) {
  const [name, N] = useState(item.name),
    [w, W] = useState(item.width),
    [raw, R] = useState(item.raw)
  const svg = output(item, raw, w),
    ref = useRef<HTMLDialogElement>(null)
  useEffect(() => ref.current?.showModal(), [])
  return (
    <dialog ref={ref} onCancel={close}>
      <div className="row">
        <h2>Export SVG</h2>
        <button title="Close" onClick={close}>
          <X />
        </button>
      </div>
      <label>
        Filename
        <input value={name} onChange={(e) => N(e.target.value)} />
      </label>
      <div className="row">
        <label>
          Width
          <input
            type="number"
            min={1}
            value={w || ''}
            onChange={(e) => W(Math.max(0, Math.min(100000, Math.round(+e.target.value))))}
          />
        </label>
        ×
        <label>
          Height
          <input
            type="number"
            min={1}
            value={w ? Math.max(1, Math.round((w * item.h) / item.w)) : ''}
            onChange={(e) =>
              W(Math.min(100000, Math.max(0, Math.round((+e.target.value * item.w) / item.h))))
            }
          />
        </label>
        <button title="Original size" onClick={() => W(item.w)}>
          <RotateCcw />
        </button>
      </div>
      <small>Aspect ratio locked · Geometry stays unchanged</small>
      <Toggle label="Unoptimised SVG" on={raw} change={() => R(!raw)} />
      <div className="row">
        {bytes(item.file.size)} <ArrowRight /> {bytes(svg.length)} ({delta(item.file.size, svg.length)})
      </div>
      <button
        className="primary"
        disabled={!w}
        onClick={() => {
          save({ name, width: w, raw })
          download(asBlob(validate(svg)), filename(name))
          close()
        }}
      >
        <Download />
        Download SVG
      </button>
    </dialog>
  )
}
function App() {
  const [compareOpt, setCompareOpt] = useState(false)
  const [items, I] = useState<Item[]>([]),
    [id, D] = useState(0),
    [shared, C] = useState(defaultConfig),
    [queue, Q] = useState<number[]>([]),
    [mask, M] = useState<Blob>(),
    [sampling, A] = useState(false),
    [panel, P] = useState(innerWidth > 780 && localStorage.panel !== 'false'),
    [exporting, E] = useState(false),
    [drag, G] = useState(false),
    [busy, B] = useState(''),
    [revision, J] = useState(0)
  const imports = useRef(0),
    input = useRef<HTMLInputElement>(null),
    runner = useRef(new Runner()),
    epoch = useRef(0),
    current = items.find((i) => i.id === id) || items[0],
    many = items.length > 1,
    config = current?.config || shared,
    { s, preset } = config
  const patch = (key: number, v: Partial<Item>) =>
    I((list) => list.map((i) => (i.id === key ? { ...i, ...v } : i)))
  const change = (v: Partial<Item>) => current && patch(current.id, v)
  function endMask() {
    setCompareOpt(false)
    if (busy === 'mask') {
      runner.current.cancel()
      B('')
    }
    M(undefined)
    A(false)
  }
  function select(key: number) {
    endMask()
    D(key)
  }
  function cancel() {
    runner.current.cancel()
    I((list) => list.map((i) => (queue.includes(i.id) ? { ...i, status: 'Cancelled' } : i)))
    Q([])
    B('')
    M(undefined)
    A(false)
  }
  function clear() {
    epoch.current++
    cancel()
    I([])
    D(0)
    E(false)
  }
  async function add(files: File[], sample = false) {
    if (!files.length) return
    if (!sample) imports.current++
    if (!sample && items.some((i) => i.sample)) clear()
    const version = epoch.current,
      nImports = imports.current
    let added: Item[] = []
    for (const file of files) {
      const item: Item = {
        id: ++serial,
        file,
        name: file.name.replace(/\.[^.]*$/, ''),
        format: '',
        w: 0,
        h: 0,
        width: 0,
        status: 'Ready',
        history: [{}],
        at: 0,
        raw: false,
        sample,
      }
      try {
        Object.assign(item, await inspect(file))
        item.width = item.w
        if (item.w * item.h > budget.pixels || file.size > budget.bytes) {
          item.oversize = true
          item.status = 'Oversized'
        }
      } catch (e) {
        item.error = (e as Error).message
        item.status = 'Failed'
      }
      if (version !== epoch.current || (sample && nImports !== imports.current)) return
      added.push(item)
    }
    I((list) => [...list, ...added])
    select(added[0].id)
    if (sample) Q([added[0].id])
    else if (innerWidth <= 780) P(true)
  }
  async function example(n: string) {
    const version = epoch.current,
      request = imports.current
    try {
      const response = await fetch('./samples/' + n + '.png')
      if (epoch.current !== version || !response.ok) return
      const b = await response.blob()
      if (epoch.current === version && request === imports.current)
        await add([new File([b], n + '.png', { type: 'image/png' })], true)
    } catch {
      /* upload remains available offline */
    }
  }
  useEffect(() => {
    example('summit')
    return () => runner.current.cancel()
  }, [])
  const active = queue[0]
  useEffect(() => {
    if (!active) return
    const i = items.find((i) => i.id === active)
    if (!i) {
      Q((q) => q.slice(1))
      return
    }
    const settings = (i.config || shared).s
    const stage = (status: string) => {
      patch(active, { status, error: '' })
      B(status)
    }
    stage('Decoding')
    const finish = (v: Partial<Item>) => {
      patch(active, v)
      Q((q) => q.slice(1))
      B('')
    }
    runner.current.start(
      { file: i.file, w: i.w, h: i.h, s: settings },
      stage,
      (result) =>
        finish({
          result: result as Result,
          status: 'Traced',
          signature: signature(settings),
          at: 0,
          history: [{}],
          raw: false,
        }),
      (error) => finish({ status: 'Failed', error }),
    )
    return () => runner.current.cancel()
  }, [active])
  function start(list: Item[]) {
    const valid = list.filter((i) => i.w && !i.oversize)
    if (
      valid.some((i) => Object.keys(i.history[i.at]).length) &&
      !confirm('Retracing will discard colour edits on the selected images. Continue?')
    )
      return
    endMask()
    Q(valid.map((i) => i.id))
    if (innerWidth <= 780) P(false)
  }
  function update(c: Config) {
    endMask()
    if (current?.config) change({ config: c })
    else C(c)
  }
  function modify(v: Settings) {
    localStorage.custom = JSON.stringify(v)
    update({ ...config, s: v, preset: 'Custom' })
  }
  function action(a: string) {
    if (a === 'reset') {
      J((x) => x + 1)
      P(true)
      return
    }
    if (a === 'sample') {
      setCompareOpt(false)
      M(undefined)
      A(!sampling)
      if (innerWidth <= 780) P(false)
      return
    }
    if (mask) {
      endMask()
      return
    }
    if (!current?.w || current.oversize) return
    setCompareOpt(false)
    A(false)
    B('mask')
    runner.current.start(
      { file: current.file, w: current.w, h: current.h, s, mask: true },
      () => {},
      (m) => {
        M(m as Blob)
        B('')
        if (innerWidth <= 780) P(false)
      },
      (err) => {
        change({ error: err })
        B('')
      },
    )
  }
  function remove(key: number) {
    if (active === key) cancel()
    else Q((q) => q.filter((k) => k !== key))
    endMask()
    I((list) => list.filter((i) => i.id !== key))
  }
  const svg = current && output(current),
    r = current?.result,
    stale = (i: Item) => !!i.result && i.signature !== signature((i.config || shared).s)
  const ready = items.filter((i) => i.result && !stale(i) && !i.error && i.status === 'Traced')
  const canTrace = items.some((i) => i.w && !i.oversize)
  const upload = () => input.current?.click()
  const sidebar = () => {
    if (innerWidth > 780) localStorage.panel = !panel
    P(!panel)
  }
  const traceBtn = (
    <button
      className="primary trace"
      disabled={!busy && !canTrace}
      onClick={() => (busy ? cancel() : start(many ? items : [current]))}
    >
      {busy ? (
        <>
          <X />
          Cancel
        </>
      ) : (
        <>
          <PenTool />
          {many ? 'Trace all' : 'Trace image'}
        </>
      )}
    </button>
  )
  return (
    <main
      onDragOver={(e) => {
        e.preventDefault()
        G(true)
      }}
      onDrop={(e) => {
        e.preventDefault()
        G(false)
        add([...e.dataTransfer.files])
      }}
    >
      <header>
        <strong>
          <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
            <rect width="32" height="32" rx="8" fill="currentColor" />
            <path d="M6 8 16 24 26 8M6 8Q16 8 16 24Q16 8 26 8" stroke="white" strokeWidth="1.7" />
            {[
              [6, 8],
              [16, 24],
              [26, 8],
            ].map(([x, y]) => (
              <rect
                key={x}
                x={x - 2.6}
                y={y - 2.6}
                width="5.2"
                height="5.2"
                rx="1"
                fill="white"
                stroke="currentColor"
              />
            ))}
          </svg>
          Vector Studio
        </strong>
        <input
          hidden
          ref={input}
          type="file"
          multiple
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => {
            add([...e.target.files!])
            e.target.value = ''
          }}
        />
        <button className="clear" title="Clear project" disabled={!items.length} onClick={clear}>
          <FolderPlus />
          <span>New project</span>
        </button>
        <div className="spacer" />
        <button className="border" onClick={upload}>
          <Upload />
          <span>Upload</span>
        </button>
        {many && (
          <button
            className="border"
            disabled={!ready.length || !!busy}
            title="Export successful files as ZIP"
            onClick={() => {
              if (
                ready.length === items.length ||
                confirm(
                  `Export ${ready.length} files? Excluded: ` +
                    items
                      .filter((i) => !ready.includes(i))
                      .map((i) => i.file.name + ' (' + (stale(i) ? 'outdated' : i.status) + ')')
                      .join(', '),
                )
              )
                zip(ready.map((i) => ({ name: i.name, svg: output(i) })))
            }}
          >
            <Archive />
            ZIP
          </button>
        )}
        <button
          className="primary"
          disabled={!ready.includes(current) || !!busy}
          onClick={() => E(true)}
        >
          <Download />
          Export SVG
        </button>
      </header>
      <div className="body">
        {panel && (
          <>
            <div className="shade" onClick={() => P(false)} />
            <aside key={revision}>
              <div className="scroll">
                <div className="sidehead">
                  <h2>Trace settings</h2>
                  <button
                    title="Restore preset defaults"
                    disabled={!!busy}
                    onClick={() =>
                      update({ preset: config.base, base: config.base, s: presets[config.base] })
                    }
                  >
                    <RotateCcw />
                  </button>
                  <button title="Close settings" className="mobile" onClick={sidebar}>
                    <X />
                  </button>
                </div>
                <Section name={many ? 'Input (' + items.length + ')' : 'Input'} icon={FileImage}>
                  <div className="files">
                    {items.map((i) => (
                      <FileRow
                        key={i.id}
                        item={i}
                        selected={i === current}
                        select={() => select(i.id)}
                        remove={() => remove(i.id)}
                        many={many}
                      />
                    ))}
                  </div>
                  {!current && (
                    <button className="border" onClick={upload}>
                      <Plus />
                      Add image
                    </button>
                  )}
                  {current?.error && <small role="alert">{current.error}</small>}
                  {current?.format === 'WebP' && <small>Only the first WebP frame is traced.</small>}
                  {current?.oversize && (
                    <>
                      <small>Over 24 MP or 40 MB. Downsampling reduces detail.</small>
                      <button
                        className="border"
                        onClick={() => {
                          const f = Math.min(0.75, Math.sqrt(budget.pixels / current.w / current.h)),
                            w = Math.max(1, Math.floor(current.w * f))
                          change({
                            w,
                            width: w,
                            h: Math.max(1, Math.floor(current.h * f)),
                            oversize: false,
                            status: 'Ready',
                          })
                        }}
                      >
                        Downsample for tracing
                      </button>
                    </>
                  )}
                  {many && !busy && (
                    <Toggle
                      label="Settings for this file only"
                      on={!!current.config}
                      change={() => {
                        endMask()
                        change({ config: current.config ? undefined : shared })
                      }}
                    />
                  )}
                </Section>
                <fieldset disabled={!!busy}>
                  <SettingsPanel
                    {...{ s, preset, action, r }}
                    update={modify}
                    choose={(p, v) => update({ preset: p, s: v, base: presets[p] ? p : config.base })}
                    available={!!current?.w && !current?.oversize}
                    mask={!!mask}
                    sample={sampling}
                    raw={!!current?.raw}
                    flip={() => {
                      setCompareOpt(false)
                      change({ raw: !current.raw })
                    }}
                    comparing={compareOpt}
                    compare={() => {
                      endMask()
                      setCompareOpt(!compareOpt)
                      if (innerWidth <= 780) P(false)
                    }}
                  />
                  {r && (
                    <Colours
                      key={current.id + ':' + r.ms}
                      svg={r.raw}
                      map={current.history[current.at]}
                      apply={(map) =>
                        change({
                          history: [...current.history.slice(0, current.at + 1), map],
                          at: current.at + 1,
                        })
                      }
                      undo={current.at ? () => change({ at: current.at - 1 }) : undefined}
                      redo={
                        current.at + 1 < current.history.length
                          ? () => change({ at: current.at + 1 })
                          : undefined
                      }
                    />
                  )}
                </fieldset>
              </div>
              <div className="actions">
                {many && !busy && (
                  <button
                    className="border"
                    disabled={!current.w || current.oversize}
                    onClick={() => start([current])}
                  >
                    Trace selected
                  </button>
                )}
                {traceBtn}
              </div>
            </aside>
          </>
        )}
        <div className="workspace">
          {current?.w ? (
            <Preview
              key={current.id + ':' + revision + ':' + compareOpt}
              file={current.file}
              rawSvg={compareOpt ? output(current, true) : undefined}
              svg={compareOpt ? output(current, false) : svg}
              w={current.w}
              h={current.h}
              mask={mask}
              sample={sampling ? (key) => modify({ ...s, key }) : undefined}
              sidebar={sidebar}
              stale={stale(current)}
              status={current.error || (current.status === 'Ready' ? '' : current.status)}
            />
          ) : (
            <>
              <button className="open" title="Toggle settings" onClick={sidebar}>
                <Settings2 />
              </button>
              <div className="empty">
                <button onClick={upload} className="target">
                  <ImagePlus />
                  <h2>{current ? 'Choose another image' : 'Drop images here'}</h2>
                  <span>{current?.error || 'PNG, JPEG or WebP · Up to 40 MB'}</span>
                  <b>Browse files</b>
                </button>
                {!items.length && (
                  <div className="examples">
                    Try a sample{' '}
                    {['summit', 'bloom', 'orbit'].map((n) => (
                      <button key={n} title={n} onClick={() => example(n)}>
                        <img alt={n} src={'./samples/' + n + '.png'} />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
          {!panel && current && !busy && (!r || stale(current)) && !mask && !sampling && (
            <button className="exit primary" onClick={sidebar}>
              <Settings2 />
              Trace settings
            </button>
          )}
          {(mask || sampling || compareOpt) && (
            <button className="exit" onClick={endMask}>
              Close {mask ? 'mask' : compareOpt ? 'comparison' : 'sampler'} <X />
            </button>
          )}
          <footer role="status">
            {busy ? (
              <>
                <LoaderCircle className="spin" />
                {busy === 'mask' ? 'Creating mask' : busy}{' '}
                {many && queue.length ? queue.length + ' left' : ''}
                <button onClick={cancel}>Cancel</button>
              </>
            ) : r ? (
              <>
                <span className="success">
                  <i />
                  {stale(current) ? 'Settings changed' : current.raw ? 'Unoptimised' : 'Traced'}
                </span>
                <em />
                <span>{(r.ms / 1000).toFixed(2)} s</span>
                <em />
                <span>{(svg.match(/<path/g) || []).length.toLocaleString()} paths</span>
                <em />
                <button
                  title="Edit colours"
                  onClick={() => {
                    P(true)
                    requestAnimationFrame(() => {
                      const btn = [...document.querySelectorAll<HTMLButtonElement>('.section')].find(
                        (x) => x.textContent === 'Edit colours',
                      )
                      if (btn?.ariaExpanded === 'false') btn.click()
                      requestAnimationFrame(() => btn?.scrollIntoView())
                    })
                  }}
                >
                  {palette(svg).length} colours
                </button>
                <div className="spacer" />
                <span>
                  {current.format} {bytes(current.file.size)}
                </span>
                <ArrowRight />
                <span>SVG {bytes(svg.length)}</span>
                <b>{delta(current.file.size, svg.length)}</b>
              </>
            ) : (
              <>
                <ShieldCheck />
                Processed locally in your browser
              </>
            )}
          </footer>
        </div>
      </div>
      <nav className="release-info" aria-label="Software licence and source">
        <span>
          © 2026 Vector Studio contributors · No warranty · Redistribution permitted under GPLv2
        </span>
        <a download href="./source.zip">
          Download source
        </a>
        <a href="./LICENSE.txt" target="_blank" rel="noopener">
          GPLv2 licence
        </a>
        <a href="./THIRD-PARTY-NOTICES.txt" target="_blank" rel="noopener">
          Third-party notices
        </a>
        <a href="./converter/NOTICES.txt" target="_blank" rel="noopener">
          Converter notices
        </a>
      </nav>
      {drag && (
        <div className="drop" onDragLeave={() => G(false)}>
          Drop images to import
        </div>
      )}
      {exporting && <Export item={current} save={change} close={() => E(false)} />}
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
