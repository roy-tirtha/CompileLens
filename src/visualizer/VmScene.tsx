import { formatBytecode } from '../compiler/ir'
import type { Instruction, SymbolEntry, VmState } from '../compiler/model'
import type { InstructionEvent } from '../compiler/vm'
import { Block, Link, Module, TagPill } from './Iso'
import { Caption } from './CompileScenes'

const stackPoint = { x: 156, y: 266 }
const cpuPoint = { x: 368, y: 182 }

const cellPoint = (index: number) => ({ x: 552 + (index % 2) * 106, y: 122 + Math.floor(index / 2) * 104 })
export const slotName = (slot: number, symbols: readonly SymbolEntry[]) =>
  slot < 0 ? `t${-slot - 1}` : symbols.find(symbol => symbol.id === slot)?.name ?? `s${slot}`

export function VmScene({ state, step, instruction, symbols, playing, speed, selectedSlot, onSelectSlot }: {
  state: VmState; step?: InstructionEvent; instruction?: Instruction; symbols: readonly SymbolEntry[]
  playing: boolean; speed: number; selectedSlot?: number; onSelectSlot?: (slot: number) => void
}) {
  const cells = Object.entries(state.memory).map(([slot, value]) => ({ slot: Number(slot), value }))
  const directSlot = step?.instruction.op === 'LOAD' ? step.instruction.arg : step?.memoryChange?.slot
  const rankedCells = cells.sort((a, b) => Number(b.slot === directSlot) - Number(a.slot === directSlot) || Number(a.slot < 0) - Number(b.slot < 0) || a.slot - b.slot)
  const visible = rankedCells.slice(0, 6).sort((a, b) => Number(a.slot < 0) - Number(b.slot < 0) || a.slot - b.slot)
  const directIndex = visible.findIndex(cell => cell.slot === directSlot)
  const memoryPoint = directIndex === -1 ? null : cellPoint(directIndex)
  const stack = state.stack.slice(-6)
  const top = { x: stackPoint.x, y: stackPoint.y + 26 - (stack.length * 19) }
  const cpu = { x: cpuPoint.x, y: cpuPoint.y + 22 }
  const opcode = step?.instruction.op
  const enteredStack = opcode === 'PUSH' || opcode === 'LOAD' || opcode === 'BIN'
  const leftStack = opcode === 'STORE' || opcode === 'PRINT' || opcode === 'RET' || opcode === 'JZ'
  const stored = step?.memoryChange?.current
  const lastOperand = step?.before.stack.at(-1)
  const newOperand = step?.after.stack.at(-1)
  const firstBinary = step?.before.stack.at(-2)
  const output = state.output.at(-1)
  const branch = step?.branch
  const current = instruction ? formatBytecode(instruction) : '—'
  const info = state.status === 'error' ? state.diagnostic?.message ?? 'Execution stopped with a runtime error.'
    : state.status === 'returned' ? `Program returned ${state.returnValue}.` : `PC ${state.pc} · next ${current}`
  const statusBadge = state.status === 'error' ? 'RUNTIME ERROR' : state.status === 'returned' ? `RET ${state.returnValue}` : `PC ${state.pc}`
  const badgeTone = state.status === 'error' ? 'error' : state.status === 'returned' ? 'sage' : 'blue'

  return <>
    <Caption title="Stack machine" detail={info} badge={statusBadge} badgeTone={badgeTone}/>
    {enteredStack && <Link key={step?.id} from={cpu} to={top} active playing={playing} duration={.72 / speed}
      tone={opcode === 'BIN' ? 'sage' : 'blue'}
      packet={newOperand === undefined ? undefined : String(newOperand)}
      label={opcode === 'BIN' ? `${firstBinary} ${'arg' in step!.instruction ? step!.instruction.arg : ''} ${lastOperand} = ${newOperand}` : undefined}/>}
    {leftStack && <Link key={step?.id} from={top} to={cpu} active playing={playing} duration={.72 / speed}
      tone="ochre"
      packet={lastOperand === undefined ? undefined : String(lastOperand)}/>}
    {memoryPoint && opcode === 'STORE' && <Link from={cpu} to={{ x: memoryPoint.x, y: memoryPoint.y + 17 }}
      active playing={playing} duration={.72 / speed} tone="sage" packet={String(stored)}/>}
    {memoryPoint && opcode === 'LOAD' && <Link from={{ x: memoryPoint.x, y: memoryPoint.y + 17 }} to={cpu}
      active playing={playing} duration={.72 / speed} tone="blue" packet={String(newOperand)}/>}
    {branch && <Link from={{ x: cpu.x, y: cpu.y + 25 }} to={{ x: 368, y: 326 }} active playing={playing}
      duration={.72 / speed} tone={branch.taken ? 'teal' : 'blue'} label={branch.taken ? 'jump taken' : 'fell through'}/>}

    <Module {...stackPoint} title="Operand stack" value={`${state.stack.length} ${state.stack.length === 1 ? 'value' : 'values'}`}
      tone="blue" size={86} active={enteredStack || leftStack}>
      <Block x={11} y={11} w={64} d={64} h={8} z={13} tone="paper"/>
      {stack.map((value, i) => {
        const isTop = i === stack.length - 1
        return <g key={i}>
          <Block x={17} y={17} w={52} d={52} h={15} z={21 + i * 19} tone={enteredStack && isTop ? 'sage' : 'blue'}/>
          <text className="diagram-value" y={11 - i * 19}>{value}</text>
        </g>
      })}
    </Module>
    {stack.length > 0 && <TagPill x={stackPoint.x - 86} y={top.y} text={`TOS: ${stack.at(-1)}`} tone="sage"/>}

    <Module {...cpuPoint} title={step ? formatBytecode(step.instruction) : current}
      value={step ? `Executed PC ${step.before.pc}` : 'Next instruction'}
      tone={state.status === 'error' ? 'error' : 'sage'} size={78} active>
      <Block x={12} y={12} w={54} d={54} h={14} z={13} tone={state.status === 'error' ? 'error' : 'sage'}/>
      <Block x={22} y={22} w={34} d={34} h={11} z={27} tone="paper"/>
      <path d="M-28 38l-6 4m15 1-6 4m45-9 6 4m-15 1 6 4" stroke={state.status === 'error' ? '#ad453b' : '#587c4b'} strokeWidth="1.7" strokeLinecap="round"/>
    </Module>

    {branch && <Module x={368} y={325} size={52} title={`PC ${branch.target}`} value="Selected path" tone="teal" active/>}
    {!branch && <Module x={368} y={325} size={52} title={state.status === 'returned' ? 'Return' : 'Console'}
      value={state.status === 'returned' ? String(state.returnValue) : output === undefined ? 'No output yet' : String(output)}
      tone={state.status === 'returned' ? 'sage' : 'paper'} active={opcode === 'PRINT' || opcode === 'RET'}/>}

    <text x="605" y="94" className="iso-label">Variable memory</text>
    {visible.length === 0 && <text x="605" y="116" className="iso-note">No allocated slots</text>}
    {visible.map(({ slot, value }, index) => {
      const name = slotName(slot, symbols)
      const isDirect = slot === directSlot
      const isSelected = slot === selectedSlot
      const isUnset = value === null
      const cellTone = isDirect ? 'sage' : isSelected ? 'ochre' : slot < 0 ? 'paper' : 'blue'
      return <Module key={slot} {...cellPoint(index)} title={name.length > 12 ? `${name.slice(0, 11)}…` : name}
        value={isUnset ? 'unset' : String(value)} tone={cellTone} size={38}
        active={isDirect || isSelected}
        onSelect={onSelectSlot && value !== null ? () => onSelectSlot(slot) : undefined}>
        <Block x={7} y={7} w={24} d={24} h={isUnset ? 8 : 15} z={13} tone={cellTone} dashed={isUnset}/>
      </Module>
    })}
    {cells.length > visible.length && <text x="601" y="430" className="iso-note">+{cells.length - visible.length} slots in inspector</text>}
  </>
}
