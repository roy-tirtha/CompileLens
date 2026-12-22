import { calculate } from './integer'
import { formatBytecode } from './ir'
import type { Diagnostic, Instruction, TraceEvent, VmState } from './model'

export const MAX_INSTRUCTIONS = 2_400
export type InstructionEvent = Extract<TraceEvent, { kind: 'instruction' }>
export type Execution = { initial: VmState; final: VmState; events: TraceEvent[] }

function step(before: VmState, instruction: Instruction) {
  const stack = [...before.stack]
  const pop = () => {
    const value = stack.pop()
    if (value === undefined) throw new Error('Operand stack underflow.')
    return value
  }
  const after: VmState = { ...before, pc: before.pc + 1, stack, status: 'running' }
  let branch: InstructionEvent['branch']
  let memoryChange: InstructionEvent['memoryChange']

  switch (instruction.op) {
    case 'PUSH': stack.push(instruction.arg); break
    case 'LOAD': {
      const value = before.memory[instruction.arg]
      if (value == null) throw new Error(`Read from uninitialized slot ${instruction.arg}.`)
      stack.push(value)
      break
    }
    case 'STORE':
    case 'DECLARE':
    case 'CLEAR': {
      const slot = instruction.arg
      const memory = { ...before.memory }
      if (instruction.op === 'CLEAR') delete memory[slot]
      else memory[slot] = instruction.op === 'DECLARE' ? null : pop()
      memoryChange = { slot, previous: before.memory[slot], current: memory[slot] }
      after.memory = memory
      break
    }
    case 'BIN': {
      const right = pop()
      stack.push(calculate(instruction.arg, pop(), right))
      break
    }
    case 'JMP':
    case 'JZ': {
      const taken = instruction.op === 'JMP' || pop() === 0
      if (taken) after.pc = instruction.arg
      branch = { taken, target: after.pc }
      break
    }
    case 'PRINT': after.output = [...before.output, pop()]; break
    case 'RET':
      after.returnValue = pop()
      after.status = 'returned'
      break
  }
  return { after, branch, memoryChange }
}

export function execute(bytecode: readonly Instruction[]): Execution {
  const initial: VmState = { pc: 0, stack: [], memory: {}, output: [], status: 'ready' }
  const events: TraceEvent[] = []
  let state = initial
  let spent = 0
  if (!bytecode.length) return { initial, final: state, events }

  function stop(message: string, instruction: Instruction) {
    const diagnostic: Diagnostic = { phase: 'execution', span: instruction.span, message }
    state = { ...state, status: 'error', diagnostic }
    events.push({ id: events.length, phase: 'execution', kind: 'diagnostic', detail: message, span: diagnostic.span, diagnostic })
  }

  while (state.status !== 'returned') {
    const instruction = bytecode[state.pc]
    if (!instruction) {
      stop(`Program counter ${state.pc} is outside the bytecode.`, bytecode[0])
      break
    }
    const cost = instruction.ticks ?? 1
    if (spent + cost > MAX_INSTRUCTIONS) {
      stop(`Instruction limit (${MAX_INSTRUCTIONS.toLocaleString('en-US')}) reached. The program may not terminate.`, instruction)
      break
    }
    try {
      spent += cost
      const { after, branch, memoryChange } = step(state, instruction)
      events.push({
        id: events.length, phase: 'execution', kind: 'instruction', span: instruction.span,
        instruction, before: state, after, branch, memoryChange,
        detail: branch
          ? `Executed ${formatBytecode(instruction)}. ${branch.taken ? 'Jumped' : 'Continued'} to address ${branch.target}.`
          : `Executed ${formatBytecode(instruction)} at address ${state.pc}.`,
      })
      state = after
    } catch (error) {
      stop(error instanceof Error ? error.message : String(error), instruction)
      break
    }
  }
  return { initial, final: state, events }
}
