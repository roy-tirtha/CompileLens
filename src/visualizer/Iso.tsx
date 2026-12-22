import { useId, type ReactNode } from 'react'
import { useReducedMotion } from 'motion/react'
import { cuboid, isoShadow, project, type Point } from './geometry'

export type Tone = 'paper' | 'sage' | 'ochre' | 'lavender' | 'teal' | 'blue' | 'error' | 'muted'

// [top, left, right, stroke, bevelHighlight]
const palette: Record<Tone, [string, string, string, string, string]> = {
  paper: ['#f7f3e6', '#e4dcc7', '#cfc5ac', '#8b806a', '#fffdf6'],
  sage: ['#e4ecd4', '#b4c79c', '#88a375', '#516c47', '#f5f9ec'],
  ochre: ['#f9eab9', '#e6be74', '#ca9b50', '#8d6428', '#fff7dc'],
  lavender: ['#efe7f7', '#cab9df', '#a996c5', '#735b8d', '#faf6fe'],
  teal: ['#dbf0e5', '#a5cbb9', '#77af99', '#447062', '#eef9f3'],
  blue: ['#e1ecf4', '#abc3d8', '#80a0bc', '#4c6a87', '#f3f8fc'],
  error: ['#fae0d8', '#e3a297', '#c77a6c', '#a33b31', '#fff2ee'],
  muted: ['#eeece2', '#dcd8cb', '#c6c1b2', '#979384', '#f7f5ee'],
}

export function Block({ x, y, w, d, h, z = 0, tone = 'paper', dashed = false, opacity = 1 }: {
  x: number; y: number; w: number; d: number; h: number; z?: number; tone?: Tone; dashed?: boolean; opacity?: number
}) {
  const faces = cuboid(x, y, w, d, h, z)
  const [top, left, right, edge, highlight] = palette[tone]
  return <g opacity={opacity} strokeLinejoin="round">
    <polygon points={faces.left} fill={left} stroke={edge} strokeWidth=".9" strokeDasharray={dashed ? '3 2.5' : undefined}/>
    <polygon points={faces.right} fill={right} stroke={edge} strokeWidth=".9" strokeDasharray={dashed ? '3 2.5' : undefined}/>
    <polygon points={faces.top} fill={top} stroke={edge} strokeWidth=".9" strokeDasharray={dashed ? '3 2.5' : undefined}/>
    {!dashed && <path d={faces.bevel} fill="none" stroke={highlight} strokeWidth="1" opacity=".85"/>}
  </g>
}

export function Floor() {
  const id = useId()
  const a = project({ x: 30, y: 0 })
  const b = project({ x: 0, y: 30 })
  return <>
    <defs>
      <pattern id={id} width={2 * a.x} height={2 * a.y} patternUnits="userSpaceOnUse">
        <path d={`M0 0 L${a.x} ${a.y} L${2 * a.x} 0 M0 ${2 * a.y} L${a.x} ${a.y} L${2 * a.x} ${2 * a.y}`}
          fill="none" stroke="#b9b298" strokeWidth=".6"/>
      </pattern>
      <radialGradient id={`${id}-fade`}>
        <stop offset="32%" stopColor="white"/><stop offset="100%" stopColor="black"/>
      </radialGradient>
      <mask id={`${id}-mask`}><ellipse cx="380" cy="242" rx="398" ry="230" fill={`url(#${id}-fade)`}/></mask>
    </defs>
    <rect x="0" y="0" width="760" height="470" fill={`url(#${id})`} mask={`url(#${id}-mask)`} transform={`translate(0 ${b.y / 4})`}/>
  </>
}

export function Link({ from, to, active = false, animated = active, playing = false, label, packet, duration = 1.25, tone = 'sage' }: {
  from: Point; to: Point; active?: boolean; animated?: boolean; playing?: boolean
  label?: string; packet?: string; duration?: number; tone?: Tone
}) {
  const reduceMotion = useReducedMotion()
  const k = .52
  const cx = from.x + (to.x - from.x) * k
  const d = `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} C ${cx.toFixed(1)} ${from.y.toFixed(1)}, ${cx.toFixed(1)} ${to.y.toFixed(1)}, ${to.x.toFixed(1)} ${to.y.toFixed(1)}`
  const midX = (from.x + to.x) / 2
  const midY = (from.y + to.y) / 2
  const activeStroke = tone === 'error' ? '#b3463c' : tone === 'blue' ? '#4f7496' : tone === 'ochre' ? '#a67428' : '#587c4b'
  const packetTone = tone === 'error' ? 'error' : tone === 'blue' ? 'blue' : tone === 'ochre' ? 'ochre' : 'sage'

  return <g className={playing ? 'animated-link playing' : 'animated-link'}>
    {active && <path d={d} fill="none" stroke={activeStroke} strokeWidth="6" opacity=".12" strokeLinecap="round"/>}
    <path d={d} fill="none" stroke={active ? activeStroke : '#b2ac97'} strokeWidth={active ? 2.4 : 1.35}
      strokeDasharray={active ? undefined : '4 5'} strokeLinecap="round"/>
    <circle cx={from.x} cy={from.y} r={active ? 3 : 2.1} fill={active ? activeStroke : '#a9a28c'}/>
    <circle cx={to.x} cy={to.y} r={active ? 3.2 : 2.2} fill={active ? activeStroke : '#a9a28c'}/>
    {active && (
      reduceMotion || !animated
        ? <g transform={`translate(${midX} ${midY})`}>
          {packet === undefined
            ? <circle r="4.2" fill={activeStroke} stroke="#fbfaf0" strokeWidth="1.5"/>
            : <>
              <Block x={-9} y={-9} w={18} d={18} h={7} tone={packetTone}/>
              <text className="packet-value" y="-1">{packet}</text>
            </>}
        </g>
        : <g style={{ offsetPath: `path("${d}")`, animationDuration: `${duration}s` }} className="data-particle">
          {packet === undefined
            ? <circle r="4.2" fill={activeStroke} stroke="#fbfaf0" strokeWidth="1.5"/>
            : <>
              <Block x={-9} y={-9} w={18} d={18} h={7} tone={packetTone}/>
              <text className="packet-value" y="-1">{packet}</text>
            </>}
        </g>
    )}
    {label && <g transform={`translate(${midX} ${midY - 20})`}>
      <rect x={-(label.length * 3.4 + 8)} y="-9" width={label.length * 6.8 + 16} height="16" rx="4"
        fill="#fcfaf1" stroke={active ? activeStroke : '#c9c4b0'} strokeWidth="1"/>
      <text className="wire-label" y="2.5">{label}</text>
    </g>}
  </g>
}

export function TagPill({ x, y, text, tone = 'paper' }: { x: number; y: number; text: string; tone?: Tone }) {
  const width = Math.max(36, text.length * 6.4 + 14)
  const [fill, , , stroke] = palette[tone]
  return <g transform={`translate(${x} ${y})`} pointerEvents="none">
    <rect x={-width / 2} y="-9" width={width} height="18" rx="4" fill={fill} stroke={stroke} strokeWidth=".9"/>
    <text y="3" className="iso-pill-text">{text}</text>
  </g>
}

export function Module({ x, y, title, value, tone = 'sage', active, muted = false, onSelect, children, size = 76 }: {
  x: number; y: number; title: string; value?: string; tone?: Tone; active?: boolean; muted?: boolean
  onSelect?: () => void; children?: ReactNode; size?: number
}) {
  const ringStroke = tone === 'error' ? '#ad453b' : '#587c4b'
  const effectiveTone: Tone = muted ? 'muted' : tone
  return <g
    transform={`translate(${x} ${y})`}
    opacity={muted ? .58 : 1}
    className={onSelect ? 'iso-module interactive' : 'iso-module'}
    role={onSelect ? 'button' : undefined}
    aria-label={onSelect ? `Inspect ${title}` : undefined}
    tabIndex={onSelect ? 0 : undefined}
    onClick={onSelect}
    onKeyDown={onSelect ? (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        onSelect()
      }
    } : undefined}
  >
    <polygon points={isoShadow(0, 0, size, size, Math.max(4, Math.round(size * .08)))} fill="#3e3627" opacity=".1"/>
    {active && <polygon points={cuboid(size <= 44 ? -5 : -8, size <= 44 ? -5 : -8, size + (size <= 44 ? 10 : 16), size + (size <= 44 ? 10 : 16), 1).top}
      fill="none" stroke={ringStroke} strokeDasharray="4 3" strokeWidth="1.5"/>}
    <Block x={0} y={0} w={size} d={size} h={7} tone="paper"/>
    <Block x={5} y={5} w={size - 10} d={size - 10} h={6} z={7} tone={effectiveTone}/>
    {children ?? <Block x={15} y={15} w={size - 30} d={size - 30} h={24} z={13} tone={effectiveTone}/>}
    <text y={size + (size <= 44 ? 14 : 14)} className="iso-label">{title}</text>
    {value && <text y={size + (size <= 44 ? 27 : 29)} className={tone === 'error' ? 'iso-note error' : 'iso-note'}>{value}</text>}
  </g>
}
