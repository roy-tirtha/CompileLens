import { formatBytecode } from '../compiler/ir'
import type { Instruction, SymbolEntry, VmState } from '../compiler/model'
import type { InstructionEvent } from '../compiler/vm'
import { Block, Link, Module } from './Iso'
import { Caption } from './CompileScenes'

const stackPoint = { x: 156, y: 266 }
const cpuPoint = { x: 368, y: 182 }

const cellPoint = (index: number) => ({ x: 550 + (index % 2) * 104, y: 147 + Math.floor(index / 2) * 85 })
export const slotName = (slot: number, symbols: readonly SymbolEntry[]) =>
  slot < 0 ? `t${-slot - 1}` : symbols.find(symbol => symbol.id === slot)?.name ?? `s${slot}`

export function VmScene({ state, step, instruction, symbols, playing, speed }: {
  state: VmState; step?: InstructionEvent; instruction?: Instruction; symbols: readonly SymbolEntry[]
  playing: boolean; speed: number
}) {
  const cells = Object.entries(state.memory).map(([slot, value]) => ({ slot: Number(slot), value }))
  const directSlot = step?.instruction.op === 'LOAD' ? step.instruction.arg : step?.memoryChange?.slot
  const rankedCells = cells.sort((a, b) => Number(b.slot === directSlot) - Number(a.slot === directSlot) || Number(a.slot < 0) - Number(b.slot < 0) || a.slot - b.slot)
  const visible = rankedCells.slice(0, 6).sort((a, b) => Number(a.slot < 0) - Number(b.slot < 0) || a.slot - b.slot)
  const directIndex = visible.findIndex(cell => cell.slot === directSlot)
  const memoryPoint = directIndex === -1 ? null : cellPoint(directIndex)
  const stack = state.stack.slice(-6)
  const top = { x: stackPoint.x, y: stackPoint.y + 34 - (stack.length * 19) }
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
  const info = state.status === 'error' ? 'Execution stopped with a runtime error.'
    : state.status === 'returned' ? `Program returned ${state.returnValue}.` : `PC ${state.pc} · next ${current}`

  return <>
    <Caption title="Stack machine" detail={info}/>
    {enteredStack && <Link key={step?.id} from={cpu} to={top} active playing={playing} duration={.72 / speed}
      packet={newOperand === undefined ? undefined : String(newOperand)}
      label={opcode === 'BIN' ? `${firstBinary} ${'arg' in step!.instruction ? step!.instruction.arg : ''} ${lastOperand}` : undefined}/>}
    {leftStack && <Link key={step?.id} from={top} to={cpu} active playing={playing} duration={.72 / speed}
      packet={lastOperand === undefined ? undefined : String(lastOperand)}/>}
    {memoryPoint && opcode === 'STORE' && <Link from={cpu} to={{ x: memoryPoint.x, y: memoryPoint.y + 17 }}
      active playing={playing} duration={.72 / speed} packet={String(stored)}/>}
    {memoryPoint && opcode === 'LOAD' && <Link from={{ x: memoryPoint.x, y: memoryPoint.y + 17 }} to={cpu}
      active playing={playing} duration={.72 / speed} packet={String(newOperand)}/>}
    {branch && <Link from={{ x: cpu.x, y: cpu.y + 25 }} to={{ x: 368, y: 326 }} active playing={playing}
      duration={.72 / speed} label={branch.taken ? 'jump taken' : 'fell through'}/>}
    <Module {...stackPoint} title="Operand stack" value={`${state.stack.length} ${state.stack.length === 1 ? 'value' : 'values'}`}
      tone="blue" size={85} active={enteredStack || leftStack}>
      {stack.map((value, i) =>
        <g key={i}>
          <Block x={17} y={17} w={51} d={51} h={15} z={15 + i * 19} tone={enteredStack && i === stack.length - 1 ? 'sage' : 'blue'}/>
          <text className="diagram-value" y={17 - i * 19}>{value}</text>
        </g>)}
    </Module>
    <Module {...cpuPoint} title={step ? formatBytecode(step.instruction) : current} value={step ? `Executed PC ${step.before.pc}` : 'Next instruction'}
      tone={state.status === 'error' ? 'error' : 'sage'} size={76} active/>
    {branch && <Module x={368} y={325} size={51} title={`PC ${branch.target}`} value="Selected path" tone="blue"/>}
    {!branch && <Module x={368} y={325} size={51} title={state.status === 'returned' ? 'Return' : 'Console'}
      value={state.status === 'returned' ? String(state.returnValue) : output === undefined ? 'No output yet' : String(output)} tone="paper"/>}
    <text x="601" y="109" className="iso-label">Variable memory</text>
    {visible.length === 0 && <text x="601" y="130" className="iso-note">No allocated slots</text>}
    {visible.map(({ slot, value }, index) => {
      const name = slotName(slot, symbols)
      return <Module key={slot} {...cellPoint(index)} title={name.length > 12 ? `${name.slice(0, 11)}…` : name}
        value={value === null ? 'unset' : String(value)} tone={slot < 0 ? 'paper' : 'blue'} size={38} active={slot === directSlot}>
        <Block x={7} y={7} w={24} d={24} h={14} z={14} tone={slot === directSlot ? 'sage' : slot < 0 ? 'paper' : 'blue'}/>
      </Module>
    })}
    {cells.length > visible.length && <text x="601" y="430" className="iso-note">+{cells.length - visible.length} slots in inspector</text>}
  </>
}
