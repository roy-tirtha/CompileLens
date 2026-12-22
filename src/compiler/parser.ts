import { fail } from './diagnostics'
import { cover, type AstNode, type BinaryOp, type Block, type EmitTrace, type Expression, type Identifier, type Program, type Span, type Statement, type Token } from './model'

const precedence: Record<BinaryOp, number> = { '==': 1, '!=': 1, '<': 2, '<=': 2, '>': 2, '>=': 2, '+': 3, '-': 3, '*': 4, '/': 4, '%': 4 }
const MAX_NESTING = 64

export class Parser {
  private cursor = 0
  private nextId = 0
  private nesting = 0

  constructor(private readonly tokens: Token[], private readonly emit: EmitTrace) {}

  private get current() { return this.tokens[this.cursor] }

  private expect(lexeme: string) {
    const token = this.current
    if (token.lexeme !== lexeme) this.error(`Expected ${JSON.stringify(lexeme)}`)
    this.cursor++
    return token
  }

  private error(message: string): never {
    const found = this.current.kind === 'eof' ? 'end of input' : JSON.stringify(this.current.lexeme)
    return fail('parse', this.current.span, `${message}, found ${found}.`)
  }

  private rule<T>(rule: string, read: () => T): T {
    const token = this.current
    if (++this.nesting > MAX_NESTING) fail('parse', token.span, `Grammar nesting exceeds ${MAX_NESTING} levels.`)
    this.emit({ phase: 'parse', kind: 'rule', span: token.span, action: 'enter', rule, token, detail: `Entered ${rule}.` })
    const value = read()
    const last = this.tokens[Math.max(0, this.cursor - 1)]
    this.emit({ phase: 'parse', kind: 'rule', span: cover(token.span, last.span), action: 'exit', rule, token: last, detail: `Completed ${rule}.` })
    this.nesting--
    return value
  }

  private node<T extends { span: Span; kind: AstNode['kind'] }>(fields: T): T & { id: number } {
    const node = { ...fields, id: this.nextId++ }
    this.emit({ phase: 'parse', kind: 'node', span: node.span, node: node as unknown as AstNode, detail: `Built ${node.kind} node #${node.id}.` })
    return node
  }

  parse(): Program {
    return this.rule('program', () => {
      const start = this.expect('int')
      this.expect('main')
      this.expect('(')
      this.expect(')')
      const body = this.block()
      if (this.current.kind !== 'eof') this.error('Expected end of input')
      return this.node({ kind: 'program', span: cover(start.span, body.span), body })
    })
  }

  private block(): Block {
    return this.rule('block', () => {
      const open = this.expect('{')
      const statements: Statement[] = []
      while (this.current.lexeme !== '}' && this.current.kind !== 'eof') statements.push(this.statement())
      const close = this.expect('}')
      return this.node({ kind: 'block', span: cover(open.span, close.span), statements })
    })
  }

  private identifier(): Identifier {
    const token = this.current
    if (token.kind !== 'identifier') this.error('Expected an identifier')
    this.cursor++
    return this.node({ kind: 'name', span: token.span, name: token.lexeme })
  }

  private statement(): Statement {
    return this.rule('statement', () => {
      const start = this.current
      switch (start.lexeme) {
        case '{': return this.block()
        case 'int': {
          this.cursor++
          const name = this.identifier()
          const initializer = this.current.lexeme === '=' ? (this.expect('='), this.expression()) : undefined
          return this.node({ kind: 'declare', name, initializer, span: cover(start.span, this.expect(';').span) })
        }
        case 'if': {
          this.cursor++
          const test = this.condition()
          const consequent = this.block()
          const alternate = this.current.lexeme === 'else' ? (this.expect('else'), this.block()) : undefined
          return this.node({ kind: 'if', test, consequent, alternate, span: cover(start.span, (alternate ?? consequent).span) })
        }
        case 'while': {
          this.cursor++
          const test = this.condition()
          const body = this.block()
          return this.node({ kind: 'while', test, body, span: cover(start.span, body.span) })
        }
        case 'return':
        case 'print': {
          this.cursor++
          const value = start.lexeme === 'print' ? this.condition() : this.expression()
          return this.node({ kind: start.lexeme, value, span: cover(start.span, this.expect(';').span) })
        }
        default: {
          if (start.kind !== 'identifier') this.error('Expected a Tiny C statement')
          const name = this.identifier()
          this.expect('=')
          const value = this.expression()
          return this.node({ kind: 'assign', name, value, span: cover(start.span, this.expect(';').span) })
        }
      }
    })
  }

  private condition() {
    this.expect('(')
    const test = this.expression()
    this.expect(')')
    return test
  }

  private expression(minimum = 1): Expression {
    return this.rule('expression', () => {
      let left = this.prefix()
      let operators = 0
      for (let operator = this.current.lexeme as BinaryOp; precedence[operator] >= minimum; operator = this.current.lexeme as BinaryOp) {
        if (++operators > MAX_NESTING) fail('parse', this.current.span, `Expression chain exceeds ${MAX_NESTING} operators.`)
        this.cursor++
        const right = this.expression(precedence[operator] + 1)
        left = this.node({ kind: 'binary', operator, left, right, span: cover(left.span, right.span) })
      }
      return left
    })
  }

  private prefix(): Expression {
    return this.rule('term', () => {
      const token = this.current
      if (token.lexeme === '+' || token.lexeme === '-') {
        this.cursor++
        const operand = this.prefix()
        return this.node({ kind: 'unary', operator: token.lexeme, operand, span: cover(token.span, operand.span) })
      }
      if (token.lexeme === '(') {
        this.cursor++
        const expression = this.expression()
        return this.node({ kind: 'group', expression, span: cover(token.span, this.expect(')').span) })
      }
      if (token.kind === 'identifier') return this.identifier()
      if (token.kind === 'integer') {
        const value = Number(token.lexeme)
        if (value > 2_147_483_647) fail('parse', token.span, 'Decimal literal exceeds 2147483647.')
        this.cursor++
        return this.node({ kind: 'integer', value, span: token.span })
      }
      return this.error('Expected an integer, identifier, unary sign, or parenthesized expression')
    })
  }
}
