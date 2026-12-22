import { formatBytecode, formatIr, formatOperand } from '../compiler/ir'
import type { CompilePhase, Diagnostic, SymbolEntry, TraceEvent, VmState } from '../compiler/model'

export type DiagnosticGuide = {
  phaseTitle: string
  summary: string
  suggestion: string
}

const phaseTitles: Record<CompilePhase | 'execution', string> = {
  lex: 'Lexical analysis (Lexer)',
  parse: 'Syntax analysis (Parser)',
  semantic: 'Semantic analysis',
  ir: 'Intermediate representation',
  optimize: 'Optimization',
  codegen: 'Code generation',
  execution: 'Virtual machine execution',
}

export function guideForDiagnostic(diagnostic: Diagnostic): DiagnosticGuide {
  const { phase, message } = diagnostic
  const phaseTitle = phaseTitles[phase]

  if (phase === 'lex') {
    if (/Unterminated/.test(message)) {
      return {
        phaseTitle,
        summary: 'A block comment opened with /* was never closed before the end of the file.',
        suggestion: 'Add a closing */ after your comment text.',
      }
    }
    if (/decimal integer/.test(message)) {
      return {
        phaseTitle,
        summary: 'Tiny C only accepts base-10 decimal integer literals.',
        suggestion: 'Write a standard decimal number (for example 18 instead of 0x12).',
      }
    }
    return {
      phaseTitle,
      summary: 'The lexer encountered a character or symbol outside the Tiny C grammar.',
      suggestion: 'Remove unsupported syntax such as #include directives or unrecognized symbols.',
    }
  }

  if (phase === 'parse') {
    if (/Expected an integer/.test(message) || /Expected expression/i.test(message)) {
      return {
        phaseTitle,
        summary: 'An operator or "=" expected a number, variable name, or parenthesized expression next.',
        suggestion: 'Provide a valid expression right after the highlighted symbol, such as int x = 0;.',
      }
    }
    if (/exceeds 2147483647/.test(message)) {
      return {
        phaseTitle,
        summary: 'Integer literals must fit within signed 32-bit range (up to 2,147,483,647).',
        suggestion: 'Use a smaller literal value or compute larger values inside expressions.',
      }
    }
    if (/Expected end of input/.test(message)) {
      return {
        phaseTitle,
        summary: 'Extra tokens appeared after main() closed.',
        suggestion: 'Place all statements inside the single int main() { ... } block.',
      }
    }
    if (/';'/.test(message)) {
      return {
        phaseTitle,
        summary: 'A statement is missing its terminating semicolon.',
        suggestion: 'Add ";" at the end of the highlighted statement.',
      }
    }
    return {
      phaseTitle,
      summary: 'The token order does not match Tiny C grammar rules.',
      suggestion: 'Check parentheses, braces { }, semicolons, and int main() { ... } structure near the marker.',
    }
  }

  if (phase === 'semantic') {
    if (/uninitialized/i.test(message)) {
      return {
        phaseTitle,
        summary: 'This variable is read on a path where it might not hold a value yet.',
        suggestion: 'Initialize it when declared (e.g. int x = 0;) or assign it on every if/else branch before reading.',
      }
    }
    if (/Undeclared/i.test(message)) {
      return {
        phaseTitle,
        summary: 'No visible declaration exists for this variable in the current block or outer scopes.',
        suggestion: 'Declare the variable with "int name = ...;" earlier in this block before using it.',
      }
    }
    if (/Duplicate declaration/i.test(message)) {
      return {
        phaseTitle,
        summary: 'Two variables with the same name were declared in the same block scope.',
        suggestion: 'Rename one variable or assign to the existing variable without "int".',
      }
    }
    return {
      phaseTitle,
      summary: 'The code is syntactically valid, but violates scoping or initialization rules.',
      suggestion: 'Verify variable declarations and initialization order.',
    }
  }

  if (phase === 'execution') {
    if (/Division by zero|Remainder by zero/.test(message)) {
      return {
        phaseTitle,
        summary: 'The right-hand divisor evaluated to 0 at runtime, which is undefined in integer division.',
        suggestion: 'Set the divisor to a non-zero value or guard the operation with an if (divisor != 0) check.',
      }
    }
    if (/Instruction limit/.test(message)) {
      return {
        phaseTitle,
        summary: 'The VM paused after reaching its 2,400-instruction safety budget.',
        suggestion: 'Ensure your while loop updates its condition variable so the condition eventually becomes 0 (false).',
      }
    }
    return {
      phaseTitle,
      summary: 'Execution stopped due to an invalid virtual machine operation.',
      suggestion: 'Step backward with Previous step to inspect the stack and memory right before the fault.',
    }
  }

  return {
    phaseTitle,
    summary: message,
    suggestion: 'Inspect the highlighted line and trace output.',
  }
}

function slotLabel(slot: number, symbols: readonly SymbolEntry[]) {
  if (slot < 0) return `t${-slot - 1}`
  return symbols.find(item => item.id === slot)?.name ?? `s${slot}`
}

export function explainEvent(event: TraceEvent, symbols: readonly SymbolEntry[]): string {
  switch (event.kind) {
    case 'scan':
      return event.text.trim()
        ? 'Scanner advances across source characters to isolate the next token.'
        : 'Scanner skips whitespace or comments without producing a token.'
    case 'token':
      return event.token.kind === 'eof'
        ? 'Reached end of source file; ready for parsing.'
        : `Grouped "${event.token.lexeme}" into a ${event.token.kind} token.`
    case 'rule':
      return event.action === 'enter'
        ? `Parser checks whether upcoming tokens match the "${event.rule}" grammar rule.`
        : `Parser completed the "${event.rule}" grammar rule.`
    case 'node':
      return `Attached a "${event.node.kind}" node to the abstract syntax tree.`
    case 'scope':
      return event.action === 'enter'
        ? `Opened lexical scope ${event.scope.id} (nesting depth ${event.scope.depth}).`
        : `Exited scope ${event.scope.id}; its local variables leave visibility.`
    case 'declare':
      return `Bound "${event.name}" to slot s${event.symbol?.id ?? '?'} in scope ${event.scopeId}.`
    case 'lookup':
      return event.initialized
        ? `Verified "${event.name}" resolves to s${event.symbol?.id ?? '?'} and is definitely initialized.`
        : `Checked "${event.name}" in scope ${event.scopeId}.`
    case 'emit':
      return `Emitted 3-address instruction "${formatIr(event.instruction)}".`
    case 'rewrite':
      return event.before === event.after
        ? `Kept "${formatIr(event.before)}" unchanged because operands depend on runtime state.`
        : `Constant folding simplified "${formatIr(event.before)}" to "${formatIr(event.after)}".`
    case 'translate':
      return event.instructions.length
        ? `Lowered "${formatIr(event.ir)}" into ${event.instructions.length} stack VM ${event.instructions.length === 1 ? 'instruction' : 'instructions'}.`
        : `Recorded jump target "${formatIr(event.ir)}" at bytecode address ${event.address}.`
    case 'instruction': {
      const { instruction, before, after, branch, memoryChange } = event
      switch (instruction.op) {
        case 'DECLARE':
          return `Allocated memory slot for "${slotLabel(instruction.arg, symbols)}" (initially unset).`
        case 'PUSH':
          return `Pushed constant ${instruction.arg} onto the operand stack.`
        case 'LOAD': {
          const loaded = after.stack.at(-1)
          return `Loaded ${loaded} from "${slotLabel(instruction.arg, symbols)}" onto the operand stack.`
        }
        case 'STORE':
          return `Popped ${memoryChange?.current} from the stack and saved it into "${slotLabel(instruction.arg, symbols)}".`
        case 'CLEAR':
          return `Cleared scope slot "${slotLabel(instruction.arg, symbols)}" on block exit.`
        case 'BIN': {
          const left = before.stack.at(-2)
          const right = before.stack.at(-1)
          const res = after.stack.at(-1)
          return `Popped ${left} and ${right}, computed ${left} ${instruction.arg} ${right} = ${res}, and pushed ${res}.`
        }
        case 'PRINT':
          return `Popped ${before.stack.at(-1)} from the stack and wrote it to the console output.`
        case 'JZ':
          return branch?.taken
            ? `Popped 0 (false) and jumped to PC ${branch.target}.`
            : `Popped ${before.stack.at(-1)} (true) and fell through to PC ${branch?.target}.`
        case 'JMP':
          return `Jumped unconditionally to PC ${branch?.target ?? instruction.arg}.`
        case 'RET':
          return `Popped ${after.returnValue} as the final return value of main().`
      }
      return `Executed ${formatBytecode(instruction)}.`
    }
    case 'diagnostic':
      return guideForDiagnostic(event.diagnostic).summary
  }
}

export type BinaryTarget = {
  key: string
  label: string
  value: number
}

export function collectBinaryTargets(vm: VmState, event: TraceEvent | undefined, symbols: readonly SymbolEntry[]): BinaryTarget[] {
  const targets: BinaryTarget[] = []
  const seen = new Set<string>()
  const pushTarget = (key: string, label: string, value: number) => {
    if (seen.has(key)) return
    seen.add(key)
    targets.push({ key, label, value })
  }

  if (event?.kind === 'instruction') {
    const { instruction, after, memoryChange } = event
    if ((instruction.op === 'PUSH' || instruction.op === 'LOAD' || instruction.op === 'BIN') && after.stack.length) {
      pushTarget('step-tos', `${instruction.op} → Stack top`, after.stack.at(-1)!)
    } else if (instruction.op === 'STORE' && memoryChange?.current != null) {
      pushTarget(`slot:${memoryChange.slot}`, `Saved ${slotLabel(memoryChange.slot, symbols)}`, memoryChange.current)
    } else if (instruction.op === 'RET' && after.returnValue !== undefined) {
      pushTarget('return', 'Return value', after.returnValue)
    }
  }

  if (vm.stack.length > 0) {
    const topIndex = vm.stack.length - 1
    pushTarget(`stack:${topIndex}`, `Stack top (#${topIndex})`, vm.stack[topIndex])
  }
  if (vm.returnValue !== undefined) {
    pushTarget('return', 'Return value', vm.returnValue)
  }

  const entries = Object.entries(vm.memory)
    .map(([slot, value]) => ({ slot: Number(slot), value }))
    .filter((entry): entry is { slot: number; value: number } => entry.value !== null)
    .sort((a, b) => Number(a.slot < 0) - Number(b.slot < 0) || a.slot - b.slot)

  for (const entry of entries) {
    pushTarget(`slot:${entry.slot}`, `${slotLabel(entry.slot, symbols)} [s${entry.slot}]`, entry.value)
  }

  for (let idx = vm.stack.length - 2; idx >= 0; idx--) {
    pushTarget(`stack:${idx}`, `Stack #${idx}`, vm.stack[idx])
  }

  return targets
}

export function formatSlotOperand(operand: Parameters<typeof formatOperand>[0]) {
  return formatOperand(operand)
}
