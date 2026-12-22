import type { BinaryOp } from './model'

export function calculate(operator: BinaryOp, left: number, right: number): number {
  switch (operator) {
    case '+': return (left + right) | 0
    case '-': return (left - right) | 0
    case '*': return Math.imul(left, right)
    case '/':
      if (right === 0) throw new Error('Division by zero.')
      return Math.trunc(left / right) | 0
    case '%':
      if (right === 0) throw new Error('Remainder by zero.')
      return (left % right) | 0
    case '<': return Number(left < right)
    case '<=': return Number(left <= right)
    case '>': return Number(left > right)
    case '>=': return Number(left >= right)
    case '==': return Number(left === right)
    case '!=': return Number(left !== right)
  }
}
