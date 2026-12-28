import { useRef, useState, type ReactNode } from 'react'
import {
  ChevronDown,
  Info,
  X,
  RotateCcw,
  Pipette,
  Undo2,
  Redo2,
  Eye,
  Palette,
  ScanLine,
  Layers,
  Settings2,
  Sparkles,
  Box,
} from 'lucide-react'
import { presets, standard, type Settings, type Result } from './model'
import { bytes, delta } from './output'
import { palette } from './svg'
export function Section({
  name,
  children,
  open = true,
  icon: Icon,
  help,
}: {
  name: string
  children: ReactNode
  open?: boolean
  icon: typeof Palette
  help?: ReactNode
}) {
  const [show, S] = useState(
    localStorage['section' + name] ? localStorage['section' + name] === 'true' : open,
  )
  return (
    <section>
      <div className={help ? 'section-with-help' : undefined}>
        <button
          className="section"
          aria-expanded={show}
          onClick={() => {
            localStorage['section' + name] = !show
            S(!show)
          }}
        >
          <Icon />
          {name}
          <ChevronDown />
        </button>
        {help}
      </div>
      {show && <div className="inner">{children}</div>}
    </section>
  )
}
const presetDescriptions: Record<string, string> = {
  'Digital illustration':
    'Start here for colourful drawings with shading, layered colours or organic curves. It keeps fine details and uses a broad palette.',
  'Flat illustration':
    'Use for stickers, characters and icons with solid fills. Start with six colours, then adjust the target to match your artwork. This helps clean up speckled edges.',
  Logo: 'Use for wordmarks and geometric designs. Strong corner preservation keeps sharp angles distinct from smooth curves.',
  'Line art':
    'Use for ink drawings and outlines. Adjust the threshold to pick up faint lines or remove marks from the paper.',
  'High detail':
    'Use for intricate patterns and fine textures. Automatic colours and minimal smoothing can create many paths and larger files.',
  'Simplified vector':
    'Use for a poster-like result with fewer colours and smoother shapes. Small details may disappear.',
  Custom:
    'Return to your latest manual settings. Vector Studio saves them in this browser when you adjust a tracing control.',
}
function PresetGuide({ current }: { current: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  return (
    <>
      <button
        className="preset-info"
        title="Preset guide"
        aria-label="Preset guide"
        aria-haspopup="dialog"
        onClick={(event) => {
          // WebKit does not always focus a button when clicked. Give the
          // native dialog a reliable focus target to restore on dismissal.
          event.currentTarget.focus({ preventScroll: true })
          ref.current?.showModal()
        }}
      >
        <Info />
      </button>
      <dialog
        className="preset-guide"
        ref={ref}
        aria-labelledby="guide-title"
        onClick={(e) => {
          if (e.target !== e.currentTarget) return
          const r = e.currentTarget.getBoundingClientRect()
          if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
            e.currentTarget.close()
        }}
      >
        <div className="row">
          <h2 id="guide-title">Which preset should I use?</h2>
          <button aria-label="Close preset guide" onClick={() => ref.current?.close()}>
            <X />
          </button>
        </div>
        <dl>
          {[...Object.keys(presets), 'Custom'].map((name) => (
            <div key={name}>
              <dt>
                {name}
                {name === current && <span>Selected</span>}
              </dt>
              <dd>{presetDescriptions[name]}</dd>
            </div>
          ))}
        </dl>
      </dialog>
    </>
  )
}
export function Select({
  name,
  value,
  list,
  onChange,
}: {
  name: string
  value: string
  list: string[]
  onChange: (s: string) => void
}) {
  return (
    <label className="select">
      <select aria-label={name} value={value} onChange={(e) => onChange(e.target.value)}>
        {list.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
      <ChevronDown />
    </label>
  )
}
export function Toggle({
  label,
  on,
  change,
  tip,
}: {
  label: string
  on: boolean
  change: () => void
  tip?: string
}) {
  return (
    <button className="toggle" role="switch" aria-checked={on} title={tip} onClick={change}>
      {label}
      <i />
    </button>
  )
}
export function SettingsPanel({
  s,
  update,
  preset,
  choose,
  mask,
  sample,
  available,
  action,
  r,
  raw,
  flip,
  comparing,
  compare,
}: {
  s: Settings
  update: (s: Settings) => void
  preset: string
  choose: (s: string, v: Settings) => void
  mask: boolean
  sample: boolean
  available: boolean
  action: (a: string) => void
  r?: Result
  raw: boolean
  flip: () => void
  comparing: boolean
  compare: () => void
}) {
  function set(k: keyof Settings, v: number | string | boolean) {
    update({ ...s, [k]: v })
  }
  const mode = s.mode === 'Black & white'
  function slider(label: string, k: keyof Settings, tip: string, max = 100, min = 0) {
    const value = Number(s[k]),
      props = {
        min,
        max,
        value,
        onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
          set(k, Math.max(min, Math.min(max, Math.round(+e.target.value)))),
      }
    return (
      <div className="slider" title={tip}>
        <label>
          {label}
          <NumberBox {...props} commit={(n) => set(k, n)} />
        </label>
        <input
          aria-label={label}
          type="range"
          {...props}
          style={{
            background: `linear-gradient(to right,var(--accent) ${((value - min) / (max - min)) * 100}%,#e5e6eb 0)`,
          }}
        />
      </div>
    )
  }
  function toggle(label: string, k: keyof Settings, tip?: string) {
    return <Toggle label={label} on={!!s[k]} change={() => set(k, !s[k])} tip={tip} />
  }
  return (
    <>
      <Section name="Preset" icon={Sparkles} help={<PresetGuide current={preset} />}>
        <Select
          name="Preset"
          value={preset}
          list={[...Object.keys(presets), 'Custom']}
          onChange={(p) => choose(p, presets[p] || JSON.parse(localStorage.custom || JSON.stringify(s)))}
        />
        {preset === 'Flat illustration' && (
          <small>
            For artwork with a few solid fills. Starts with six colours and smooths speckled edges.
          </small>
        )}
        {preset === 'High detail' && <small>Automatic colours may produce very complex files.</small>}
      </Section>
      <Section name="Colour" icon={Palette}>
        <Select
          name="Colour mode"
          value={s.mode}
          list={['Colour', 'Grayscale', 'Black & white']}
          onChange={(v) => set('mode', v)}
        />
        {mode ? (
          <>
            {slider('Threshold', 'threshold', 'Separate foreground from paper', 255)}
            {toggle('Invert', 'invert')}
          </>
        ) : (
          <>
            {!s.auto &&
              slider('Target colours', 'colors', 'Approximate palette per opacity layer', 256, 2)}
            {toggle('Auto colours', 'auto', 'Use automatic clustering without a palette target')}
          </>
        )}
      </Section>
      <Section name="Precision and paths" icon={ScanLine}>
        {s.style !== 'Pixel edges' &&
          slider('Precision', 'precision', 'Higher precision retains more irregular contours')}
        {s.style === 'Curves' && (
          <>
            {slider('Path smoothing', 'smoothing', 'Smooth small changes in curvature')}
            {slider('Corner preservation', 'corners', 'Retain sharp changes of direction')}
          </>
        )}
        {slider('Noise removal', 'noise', 'Larger values can remove dots and thin details')}
        {s.noise > 0 && <small>Tiny details may disappear.</small>}
        <div className="row">
          Path style
          <Select
            name="Path style"
            value={s.style}
            list={['Curves', 'Polygons', 'Pixel edges']}
            onChange={(v) => set('style', v)}
          />
        </div>
      </Section>
      <Section name="Background" icon={Layers} open={false}>
        {toggle('Preserve transparency', 'alpha', 'When off, flatten onto white')}
        {toggle('Remove background', 'remove')}
        {s.remove && (
          <>
            <div className="row">
              Background
              <input
                type="color"
                aria-label="Background colour"
                value={s.key}
                onChange={(e) => set('key', e.target.value)}
              />
              <button
                disabled={!available}
                title="Sample original"
                aria-pressed={sample}
                onClick={() => action('sample')}
              >
                <Pipette />
              </button>
            </div>
            {sample && <small>Click a pixel on the original.</small>}
            {slider('Tolerance', 'tolerance', 'Colour distance from selected background')}
            {toggle('Remove all matches', 'all', 'Off removes only edge-connected pixels')}
            <button className="border" disabled={!available} onClick={() => action('mask')}>
              <Eye />
              {mask ? 'Close mask' : 'Preview mask'}
            </button>
          </>
        )}
      </Section>
      <Section name="Optimisation" icon={Box} open={false}>
        <Select
          name="Optimisation level"
          value={s.level}
          list={['Off', 'Lossless', 'Balanced', 'Maximum']}
          onChange={(v) => set('level', v)}
        />
        {r && (
          <>
            <div>Unoptimised {bytes(r.raw.length)}</div>
            <div>
              Result {bytes(r.svg.length)} ({delta(r.raw.length, r.svg.length)})
            </div>
            {r.svg !== r.raw && (
              <button className="border" onClick={compare}>
                <Eye />
                {comparing ? 'Close comparison' : 'Compare versions'}
              </button>
            )}
            <Toggle label="View unoptimised" on={raw} change={flip} />
            {r.note && <small>{r.note}</small>}
          </>
        )}
      </Section>
      <Section name="Advanced" icon={Settings2} open={false}>
        <small>
          Partial opacity is approximated. Gradients and textured strokes can increase SVG size.
        </small>
        <button className="border" onClick={() => choose('Digital illustration', standard)}>
          <RotateCcw />
          Reset settings
        </button>
        <button
          className="border"
          onClick={() => {
            for (const key of Object.keys(localStorage))
              if (key.startsWith('section') || ['custom', 'bg', 'panel'].includes(key))
                localStorage.removeItem(key)
            action('reset')
          }}
        >
          Reset preferences
        </button>
      </Section>
    </>
  )
}
export type Paint = Record<string, string>
export function Colours({
  svg,
  map,
  apply,
  undo,
  redo,
}: {
  svg: string
  map: Paint
  apply: (v: Paint) => void
  undo?: () => void
  redo?: () => void
}) {
  const [key, K] = useState(''),
    [limit, L] = useState(60)
  const colors = palette(svg),
    k = key || colors[0]?.[0],
    value = map[k] || k
  if (!value) return null
  return (
    <Section name="Edit colours" icon={Palette} open={false}>
      <div className="swatches">
        {colors.slice(0, limit).map(([v, n]) => (
          <button
            key={v}
            title={v + ' · ' + n + ' paths'}
            aria-pressed={k === v}
            onClick={() => K(v)}
            style={{ background: map[v] || v }}
          />
        ))}
      </div>
      {limit < colors.length && <button onClick={() => L(limit + 120)}>Show more colours</button>}
      <div className="row">
        <input
          type="color"
          aria-label="New colour"
          value={value}
          onChange={(e) => apply({ ...map, [k]: e.target.value })}
        />
        <input
          aria-label="Hex colour"
          key={value}
          defaultValue={value}
          maxLength={7}
          onBlur={(e) => {
            if (/^#[0-9a-f]{6}$/i.test(e.target.value)) apply({ ...map, [k]: e.target.value })
            else e.target.value = value
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
          }}
        />
        <button title="Undo" disabled={!undo} onClick={undo}>
          <Undo2 />
        </button>
        <button title="Redo" disabled={!redo} onClick={redo}>
          <Redo2 />
        </button>
        <button title="Reset colours" onClick={() => apply({})}>
          <RotateCcw />
        </button>
      </div>
    </Section>
  )
}

function NumberBox({
  min,
  max,
  value,
  commit,
}: {
  min: number
  max: number
  value: number
  commit: (n: number) => void
}) {
  const [draft, setDraft] = useState<string>()
  return (
    <input
      type="number"
      min={min}
      max={max}
      value={draft ?? value}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        const str = e.target.value
        setDraft(str)
        if (str && +str >= min && +str <= max) commit(Math.round(+str))
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
      }}
      onBlur={() => {
        if (draft) commit(Math.min(max, Math.max(min, Math.round(+draft))))
        setDraft(undefined)
      }}
    />
  )
}
