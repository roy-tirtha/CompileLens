import { calculate } from './integer'
import type { Block, EmitTrace, Expression, Identifier, Instruction, IR, Operand, Program, Span, Statement, Symbols } from './model'

type WithoutMeta<T> = T extends IR ? Omit<T, 'id' | 'span'> : never
type Operation = WithoutMeta<IR>

const constant = (value: number): Operand => ({ kind: 'constant', value })
const slot = (value: number): Operand => ({ kind: 'slot', value })

export function formatOperand(operand: Operand) {
  if (operand.kind === 'constant') return String(operand.value)
  return operand.kind === 'temp' ? `t${operand.value}` : `s${operand.value}`
}

export function formatIr(instruction: IR): string {
  switch (instruction.op) {
    case 'copy': return `${formatOperand(instruction.target)} = ${formatOperand(instruction.value)}`
    case 'binary': return `${formatOperand(instruction.target)} = ${formatOperand(instruction.left)} ${instruction.operator} ${formatOperand(instruction.right)}`
    case 'jump': return `goto L${instruction.label}`
    case 'label': return `L${instruction.label}:`
    case 'jz': return `ifz ${formatOperand(instruction.value)} goto L${instruction.label}`
    case 'print': return `print ${formatOperand(instruction.value)}`
    case 'return': return `return ${formatOperand(instruction.value)}`
    case 'declare': return `declare s${instruction.slot}`
    case 'clear': return `clear s${instruction.slot}`
  }
}

export function generateIr(program: Program, symbols: Symbols, emit: EmitTrace): IR[] {
  const result: IR[] = []
  let temporary = 0
  let nextLabel = 0
  const temp = (): Operand => ({ kind: 'temp', value: temporary++ })
  const binding = (name: Identifier) => symbols.bindings.get(name.id)!
  const add = (operation: Operation, span: Span) => {
    const instruction = { ...operation, id: result.length, span }
    result.push(instruction)
    emit({ phase: 'ir', kind: 'emit', span, instruction, detail: `Emitted ${formatIr(instruction)}.` })
  }

  function expression(node: Expression): Operand {
    switch (node.kind) {
      case 'integer': return constant(node.value)
      case 'name': return slot(binding(node))
      case 'group': return expression(node.expression)
      case 'unary': {
        const right = expression(node.operand)
        if (node.operator === '+') return right
        const target = temp()
        add({ op: 'binary', target, operator: '-', left: constant(0), right }, node.span)
        return target
      }
      case 'binary': {
        const left = expression(node.left)
        const right = expression(node.right)
        const target = temp()
        add({ op: 'binary', target, operator: node.operator, left, right }, node.span)
        return target
      }
    }
  }

  function block(node: Block) {
    for (const child of node.statements) statement(child)
    const scopeId = symbols.blocks.get(node.id)
    for (const symbol of symbols.entries) {
      if (symbol.scopeId === scopeId) add({ op: 'clear', slot: symbol.id }, node.span)
    }
  }

  function statement(node: Statement) {
    const { span } = node
    switch (node.kind) {
      case 'block': block(node); break
      case 'declare': {
        const address = binding(node.name)
        add({ op: 'declare', slot: address }, span)
        if (node.initializer) add({ op: 'copy', target: slot(address), value: expression(node.initializer) }, span)
        break
      }
      case 'assign':
        add({ op: 'copy', target: slot(binding(node.name)), value: expression(node.value) }, span)
        break
      case 'print':
      case 'return':
        add({ op: node.kind, value: expression(node.value) }, span)
        break
      case 'if': {
        const otherwise = nextLabel++
        const end = node.alternate ? nextLabel++ : otherwise
        add({ op: 'jz', value: expression(node.test), label: otherwise }, node.test.span)
        block(node.consequent)
        if (node.alternate) {
          add({ op: 'jump', label: end }, span)
          add({ op: 'label', label: otherwise }, span)
          block(node.alternate)
        }
        add({ op: 'label', label: end }, span)
        break
      }
      case 'while': {
        const head = nextLabel++
        const end = nextLabel++
        add({ op: 'label', label: head }, span)
        add({ op: 'jz', value: expression(node.test), label: end }, node.test.span)
        block(node.body)
        add({ op: 'jump', label: head }, span)
        add({ op: 'label', label: end }, span)
        break
      }
    }
  }

  block(program.body)
  const end = program.body.span.end
  add({ op: 'return', value: constant(0) }, { start: end, end })
  return result
}

export function optimize(ir: IR[], emit: EmitTrace): IR[] {
  // Temporaries are written once in the instruction stream and used only after
  // their definitions in the same expression. Variable slots can be reassigned.
  const values = new Map<number, Operand>()
  const known = (operand: Operand) => operand.kind === 'temp' ? values.get(operand.value) ?? operand : operand

  return ir.map(before => {
    let after = before
    switch (before.op) {
      case 'binary': {
        const left = known(before.left)
        const right = known(before.right)
        const fault = (before.operator === '/' || before.operator === '%') && right.value === 0
        if (left.kind === 'constant' && right.kind === 'constant' && !fault) {
          const value = constant(calculate(before.operator, left.value, right.value))
          values.set(before.target.value, value)
          after = { id: before.id, span: before.span, op: 'copy', target: before.target, value, folded: true }
        } else if (left !== before.left || right !== before.right) {
          after = { ...before, left, right }
        }
        break
      }
      case 'copy':
      case 'return':
      case 'print':
      case 'jz': {
        const value = known(before.value)
        if (value !== before.value) after = { ...before, value }
        break
      }
    }
    emit({
      phase: 'optimize', kind: 'rewrite', span: before.span, before, after,
      detail: before === after ? `Kept ${formatIr(before)}.` : `Simplified ${formatIr(before)} to ${formatIr(after)}.`,
    })
    return after
  })
}

export function formatBytecode(instruction: Instruction) {
  return 'arg' in instruction ? `${instruction.op} ${instruction.arg}` : instruction.op
}
