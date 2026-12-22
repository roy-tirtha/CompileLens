import { Block, Link, Module, type Tone } from './Iso'
import type { Phase } from '../compiler/model'

const stations: { phase: Phase; name: string; x: number; y: number; tone: Tone }[] = [
  { phase: 'overview', name: 'Source', x: 106, y: 150, tone: 'sage' },
  { phase: 'lex', name: 'Lexer', x: 286, y: 112, tone: 'ochre' },
  { phase: 'parse', name: 'Parser', x: 466, y: 80, tone: 'lavender' },
  { phase: 'semantic', name: 'Semantics', x: 646, y: 112, tone: 'teal' },
  { phase: 'ir', name: 'IR builder', x: 646, y: 277, tone: 'ochre' },
  { phase: 'optimize', name: 'Optimizer', x: 466, y: 311, tone: 'teal' },
  { phase: 'codegen', name: 'Codegen', x: 286, y: 278, tone: 'blue' },
  { phase: 'execution', name: 'Stack VM', x: 106, y: 314, tone: 'blue' },
]

function Hardware({ phase, tone }: { phase: Phase; tone: Tone }) {
  if (phase === 'overview') return <>
    <Block x={17} y={16} w={42} d={41} h={5} z={14} tone="sage"/>
    <Block x={18} y={13} w={35} d={38} h={5} z={21}/>
    <Block x={18} y={9} w={34} d={37} h={4} z={26}/>
    <path d="M-7 1l15 8m-23-4 15 8m-21-3 10 5" stroke="#6b805d" strokeWidth="1.8"/>
  </>
  if (phase === 'lex') return <>
    <Block x={11} y={14} w={13} d={44} h={18} z={14} tone={tone}/>
    <Block x={29} y={14} w={13} d={44} h={30} z={14} tone={tone}/>
    <Block x={47} y={14} w={13} d={44} h={22} z={14} tone={tone}/>
  </>
  if (phase === 'parse') return <>
    <Block x={16} y={17} w={42} d={42} h={7} z={14} tone={tone}/>
    <Block x={19} y={33} w={17} d={19} h={14} z={21} tone={tone}/>
    <Block x={40} y={32} w={14} d={21} h={14} z={21} tone={tone}/>
    <Block x={24} y={18} w={27} d={22} h={25} z={21} tone={tone}/>
  </>
  if (phase === 'semantic' || phase === 'optimize') return <>
    <Block x={15} y={15} w={46} d={46} h={8} z={14} tone={tone}/>
    <Block x={21} y={20} w={35} d={35} h={9} z={25} tone={tone}/>
    <Block x={28} y={27} w={22} d={22} h={9} z={37} tone={tone}/>
  </>
  if (phase === 'ir') return <>
    <Block x={14} y={15} w={46} d={12} h={18} z={14} tone={tone}/>
    <Block x={14} y={32} w={46} d={12} h={18} z={14} tone={tone}/>
    <Block x={14} y={49} w={46} d={12} h={18} z={14} tone={tone}/>
  </>
  return <>
    <Block x={14} y={14} w={48} d={48} h={13} z={14} tone={tone}/>
    <Block x={22} y={22} w={32} d={32} h={9} z={27} tone={tone}/>
    <Block x={29} y={29} w={18} d={18} h={6} z={36} tone="paper"/>
    <path d="M-29 36l-7 4m16 1-7 4m16 2-7 4m47-15 7 4m-16 1 7 4m-16 2 7 4" stroke="#57748b" strokeWidth="2"/>
  </>
}

export function Pipeline({ active, labels, select, playing, speed = 1, available, failure }: {
  active: number; labels: Partial<Record<Phase, string>>; select?: (phase: Phase) => void
  playing?: boolean; speed?: number; available?: (phase: Phase) => boolean; failure?: Phase
}) {
  return <>
    {stations.slice(1).map((to, index) => {
      const from = stations[index]
      const direction = Math.sign(to.x - from.x)
      return <Link key={to.phase}
        from={{ x: from.x + direction * 46, y: from.y + (direction ? 48 : 67) }}
        to={{ x: to.x - direction * 46, y: to.y + (direction ? 44 : 12) }}
        active={index + 1 <= active} animated={index + 1 === active} playing={playing} duration={1.1 / speed}
      />
    })}
    {stations.map((station, index) => ({ ...station, index })).sort((a, b) => a.y - b.y).map(station =>
      <Module key={station.phase} x={station.x} y={station.y} title={station.name}
        tone={failure === station.phase ? 'error' : station.tone} active={station.index === active}
        value={labels[station.phase]}
        onSelect={station.phase !== 'overview' && select && available?.(station.phase) ? () => select(station.phase) : undefined}>
        <Hardware phase={station.phase} tone={station.tone}/>
      </Module>,
    )}
  </>
}
