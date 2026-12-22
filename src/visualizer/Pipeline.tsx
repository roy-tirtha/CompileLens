import { Block, Link, Module, TagPill, type Tone } from './Iso'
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
    <Block x={15} y={14} w={46} d={46} h={6} z={13} tone={tone}/>
    <Block x={18} y={11} w={36} d={38} h={5} z={20} tone="paper"/>
    <Block x={18} y={8} w={34} d={36} h={4} z={26} tone="paper"/>
    <path d="M-7 1l16 9m-24-4 16 9m-22-4 10 5" stroke="#5f7951" strokeWidth="1.7" strokeLinecap="round"/>
  </>
  if (phase === 'lex') return <>
    <Block x={11} y={14} w={13} d={46} h={16} z={13} tone={tone}/>
    <Block x={29} y={14} w={13} d={46} h={28} z={13} tone={tone}/>
    <Block x={47} y={14} w={13} d={46} h={21} z={13} tone={tone}/>
    <Block x={18} y={24} w={38} d={8} h={5} z={41} tone="paper" opacity={.9}/>
  </>
  if (phase === 'parse') return <>
    <Block x={16} y={16} w={44} d={44} h={7} z={13} tone={tone}/>
    <Block x={18} y={35} w={16} d={19} h={13} z={20} tone={tone}/>
    <Block x={41} y={34} w={15} d={20} h={13} z={20} tone={tone}/>
    <Block x={25} y={18} w={26} d={20} h={22} z={20} tone={tone}/>
    <Block x={31} y={22} w={14} d={12} h={8} z={42} tone="paper"/>
  </>
  if (phase === 'semantic') return <>
    <Block x={13} y={13} w={50} d={50} h={7} z={13} tone={tone}/>
    <Block x={19} y={19} w={38} d={38} h={8} z={21} tone={tone}/>
    <Block x={26} y={26} w={24} d={24} h={11} z={30} tone="paper"/>
    <Block x={32} y={32} w={12} d={12} h={6} z={41} tone={tone}/>
  </>
  if (phase === 'ir') return <>
    <Block x={14} y={14} w={48} d={12} h={16} z={13} tone={tone}/>
    <Block x={14} y={32} w={48} d={12} h={16} z={13} tone={tone}/>
    <Block x={14} y={50} w={48} d={12} h={16} z={13} tone={tone}/>
  </>
  if (phase === 'optimize') return <>
    <Block x={15} y={15} w={46} d={46} h={8} z={13} tone={tone}/>
    <Block x={21} y={21} w={34} d={34} h={9} z={23} tone="ochre"/>
    <Block x={28} y={28} w={20} d={20} h={11} z={34} tone={tone}/>
  </>
  if (phase === 'codegen') return <>
    <Block x={14} y={14} w={22} d={48} h={19} z={13} tone={tone}/>
    <Block x={41} y={14} w={21} d={21} h={24} z={13} tone={tone}/>
    <Block x={41} y={40} w={21} d={21} h={15} z={13} tone="paper"/>
  </>
  return <>
    <Block x={14} y={14} w={48} d={48} h={12} z={13} tone={tone}/>
    <Block x={22} y={22} w={32} d={32} h={9} z={25} tone={tone}/>
    <Block x={29} y={29} w={18} d={18} h={6} z={34} tone="paper"/>
    <path d="M-29 36l-7 4m16 1-7 4m16 2-7 4m47-15 7 4m-16 1 7 4m-16 2 7 4" stroke="#53718d" strokeWidth="2" strokeLinecap="round"/>
  </>
}

export function Pipeline({ active, labels, select, playing, speed = 1, available, failure }: {
  active: number; labels: Partial<Record<Phase, string>>; select?: (phase: Phase) => void
  playing?: boolean; speed?: number; available?: (phase: Phase) => boolean; failure?: Phase
}) {
  const failureIndex = failure ? stations.findIndex(item => item.phase === failure) : -1
  return <>
    {stations.slice(1).map((to, index) => {
      const from = stations[index]
      const direction = Math.sign(to.x - from.x)
      const isFailedLink = failureIndex >= 0 && index + 1 === failureIndex
      const isAfterFailure = failureIndex >= 0 && index + 1 > failureIndex
      return <Link key={to.phase}
        from={{ x: from.x + direction * 46, y: from.y + (direction ? 48 : 67) }}
        to={{ x: to.x - direction * 46, y: to.y + (direction ? 44 : 12) }}
        active={!isAfterFailure && index + 1 <= active}
        animated={index + 1 === active && !isFailedLink}
        playing={playing}
        duration={1.1 / speed}
        tone={isFailedLink ? 'error' : to.tone}
      />
    })}
    {stations.map((station, index) => ({ ...station, index })).sort((a, b) => a.y - b.y).map(station => {
      const failed = failure === station.phase
      const muted = failureIndex >= 0 && station.index > failureIndex
      const effectiveTone: Tone = failed ? 'error' : muted ? 'muted' : station.tone
      return <g key={station.phase}>
        <Module x={station.x} y={station.y} title={station.name}
          tone={effectiveTone} active={station.index === active || failed} muted={muted}
          value={failed ? 'Stopped here' : labels[station.phase]}
          onSelect={station.phase !== 'overview' && select && available?.(station.phase) ? () => select(station.phase) : undefined}>
          <Hardware phase={station.phase} tone={effectiveTone}/>
        </Module>
        {failed && <TagPill x={station.x} y={station.y - 22} text="HALTED" tone="error"/>}
      </g>
    })}
  </>
}
