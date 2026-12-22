import { formatIr } from './ir'
import type { EmitTrace, Instruction, IR, Operand } from './model'

type WithoutSource<T> = T extends Instruction ? Omit<T, 'span' | 'irId'> : never
type Operation = WithoutSource<Instruction>

function address(operand: Operand) {
  return operand.kind === 'temp' ? -operand.value - 1 : operand.value
}

export function lower(ir: IR[], emit: EmitTrace): Instruction[] {
  const bytecode: Instruction[] = []
  const labels = new Map<number, number>()
  const jumps: { instruction: { arg: number }; label: number }[] = []
  const ranges: { ir: IR; start: number; end: number }[] = []

  for (const line of ir) {
    const start = bytecode.length
    const write = (operation: Operation) => {
      const instruction = { ...operation, span: line.span, irId: line.id }
      bytecode.push(instruction)
      return instruction
    }
    const load = (value: Operand, ticks?: number) => write(value.kind === 'constant' ? { op: 'PUSH', arg: value.value, ticks } : { op: 'LOAD', arg: address(value) })
    const jump = (op: 'JZ' | 'JMP', label: number) => {
      const instruction = { op, arg: -1, span: line.span, irId: line.id }
      bytecode.push(instruction)
      jumps.push({ instruction, label })
    }

    switch (line.op) {
      case 'label': labels.set(line.label, start); break
      case 'declare': write({ op: 'DECLARE', arg: line.slot }); break
      case 'clear': write({ op: 'CLEAR', arg: line.slot }); break
      case 'copy':
        // A folded operation replaces two loads and a binary instruction.
        // Charge the original cost so optimization preserves bounded output.
        load(line.value, line.folded ? 3 : undefined)
        write({ op: 'STORE', arg: address(line.target) })
        break
      case 'binary':
        load(line.left)
        load(line.right)
        write({ op: 'BIN', arg: line.operator })
        write({ op: 'STORE', arg: address(line.target) })
        break
      case 'jump': jump('JMP', line.label); break
      case 'jz': load(line.value); jump('JZ', line.label); break
      case 'print': load(line.value); write({ op: 'PRINT' }); break
      case 'return': load(line.value); write({ op: 'RET' }); break
    }
    ranges.push({ ir: line, start, end: bytecode.length })
  }

  for (const { instruction, label } of jumps) {
    const target = labels.get(label)
    if (target === undefined) throw new Error(`Missing IR label L${label}.`)
    instruction.arg = target
  }
  for (const { ir: line, start, end } of ranges) {
    const instructions = bytecode.slice(start, end)
    emit({
      phase: 'codegen', kind: 'translate', span: line.span, ir: line, instructions, address: start,
      detail: instructions.length
        ? `Lowered ${formatIr(line)} to ${instructions.length} instruction(s) at address ${start}.`
        : `Bound ${formatIr(line)} to address ${start}.`,
    })
  }
  return bytecode
}
