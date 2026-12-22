import { useId, type ReactNode } from 'react'
import { useReducedMotion } from 'motion/react'
import { cuboid, project, type Point } from './geometry'

export type Tone = 'paper' | 'sage' | 'ochre' | 'lavender' | 'teal' | 'blue' | 'error'
const palette: Record<Tone, [string, string, string, string]> = {
  paper: ['#f3efe0', '#ded6be', '#c9c0a7', '#8d826c'],
  sage: ['#e1e9d1', '#adc095', '#849e72', '#5a7550'],
  ochre: ['#f6e5b6', '#e4bb72', '#c99b52', '#91692e'],
  lavender: ['#ebe2f4', '#c5b4da', '#a694c1', '#786091'],
  teal: ['#d7ebe0', '#a2c6b7', '#77ad98', '#4b7669'],
  blue: ['#dce8f0', '#a8bfd3', '#7f9eb8', '#53718d'],
  error: ['#f5d9d0', '#de9d92', '#c4796c', '#ad453b'],
}

export function Block({ x, y, w, d, h, z = 0, tone = 'paper' }: {
  x: number; y: number; w: number; d: number; h: number; z?: number; tone?: Tone
}) {
  const faces = cuboid(x, y, w, d, h, z)
  const [top, left, right, edge] = palette[tone]
  return <g stroke={edge} strokeWidth=".9" strokeLinejoin="round">
    <polygon points={faces.left} fill={left} />
    <polygon points={faces.right} fill={right} />
    <polygon points={faces.top} fill={top} />
  </g>
}

export function Floor() {
  const id = useId()
  const a = project({ x: 28, y: 0 })
  const b = project({ x: 0, y: 28 })
  return <>
    <defs>
      <pattern id={id} width={2 * a.x} height={2 * a.y} patternUnits="userSpaceOnUse">
        <path d={`M0 0 L${a.x} ${a.y} L${2 * a.x} 0 M0 ${2 * a.y} L${a.x} ${a.y} L${2 * a.x} ${2 * a.y}`} fill="none" stroke="#ada68c" strokeWidth=".65"/>
      </pattern>
      <radialGradient id={`${id}-fade`}>
        <stop offset="28%" stopColor="white" /><stop offset="100%" stopColor="black" />
      </radialGradient>
      <mask id={`${id}-mask`}><ellipse cx="380" cy="246" rx="394" ry="225" fill={`url(#${id}-fade)`}/></mask>
    </defs>
    <rect x="0" y="0" width="760" height="470" fill={`url(#${id})`} mask={`url(#${id}-mask)`} transform={`translate(0 ${b.y / 4})`} />
  </>
}

export function Link({ from, to, active = false, animated = active, playing = false, label, packet, duration = 1.3 }: {
  from: Point; to: Point; active?: boolean; animated?: boolean; playing?: boolean; label?: string; packet?: string; duration?: number
}) {
  const reduceMotion = useReducedMotion()
  const k = .54
  const x = from.x + (to.x - from.x) * k
  const d = `M ${from.x} ${from.y} C ${x} ${from.y}, ${x} ${to.y}, ${to.x} ${to.y}`
  return <g className={playing ? 'animated-link playing' : 'animated-link'}>
    <path d={d} fill="none" stroke={active ? '#6d895c' : '#aaa48f'} strokeWidth={active ? 2.5 : 1.4} strokeDasharray={active ? undefined : '4 5'}/>
    {active && (
      reduceMotion || !animated
        ? <circle cx={(from.x + to.x) / 2} cy={(from.y + to.y) / 2} r="3.7" fill="#608350" stroke="#fbfaf0" strokeWidth="1.4"/>
        : <g style={{ offsetPath: `path("${d}")`, animationDuration: `${duration}s` }} className="data-particle">
          {packet === undefined ? <circle r="4" fill="#628852" stroke="#fbfaf0" strokeWidth="1.4"/> : <>
            <Block x={-8} y={-8} w={16} d={16} h={7} tone="sage"/>
            <text className="packet-value" y="-1">{packet}</text>
          </>}
        </g>
    )}
    {label && <text className="wire-label" x={(from.x + to.x) / 2} y={(from.y + to.y) / 2 - 9}>{label}</text>}
  </g>
}

export function Module({ x, y, title, value, tone = 'sage', active, onSelect, children, size = 76 }: {
  x: number; y: number; title: string; value?: string; tone?: Tone; active?: boolean
  onSelect?: () => void; children?: ReactNode; size?: number
}) {
  return <g
    transform={`translate(${x} ${y})`}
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
    <ellipse cy={size / 2 + 7} rx={size * .85} ry={size * .32} fill="#4f4735" opacity=".09"/>
    {active && <polygon points={cuboid(-10, -10, size + 20, size + 20, 1).top} fill="none" stroke="#68875a" strokeDasharray="4 3" strokeWidth="1.3" />}
    <Block x={0} y={0} w={size} d={size} h={8} />
    <Block x={5} y={5} w={size - 10} d={size - 10} h={6} z={8} tone={tone}/>
    {children ?? <Block x={15} y={15} w={size - 30} d={size - 30} h={28} z={14} tone={tone}/>}
    <text y={size + 14} className="iso-label">{title}</text>
    {value && <text y={size + 30} className="iso-note">{value}</text>}
  </g>
}
