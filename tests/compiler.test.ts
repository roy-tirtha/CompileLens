import { describe, expect, it } from 'vitest'
import { compile } from '../src/compiler'
import { lower } from '../src/compiler/codegen'
import { formatIr } from '../src/compiler/ir'
import { MAX_SOURCE_LENGTH, MAX_TOKENS } from '../src/compiler/lexer'
import { compilePhases } from '../src/compiler/model'
import { execute, MAX_INSTRUCTIONS } from '../src/compiler/vm'
import { examples } from '../src/app/examples'

const run = (body: string) => {
  const result = compile(`int main() { ${body} }`)
  expect(result.diagnostics).toEqual([])
  return execute(result.bytecode)
}

describe('lexing and parsing', () => {
  it('groups lexemes, skips two comment styles, and reports CRLF spans', () => {
    const source = 'int main() {\r\n/* a\r\nb */ int var_2=42; // comment\r\nreturn var_2;}'
    const result = compile(source)
    expect(result.tokens.map(token => token.lexeme)).toEqual(['int', 'main', '(', ')', '{', 'int', 'var_2', '=', '42', ';', 'return', 'var_2', ';', '}', ''])
    expect(result.tokens[6]).toMatchObject({ kind: 'identifier', span: { start: { line: 3, column: 10 }, end: { line: 3, column: 15 } } })
    expect(result.trace.lex.filter(event => event.kind === 'scan').map(event => event.text).join('')).toBe(source)
  })

  it('builds binary expression nodes bottom-up in precedence order', () => {
    const result = compile('int main() { return 2 + 3 * 4; }')
    expect(result.ast?.body.statements[0]).toMatchObject({ kind: 'return', value: { operator: '+', right: { operator: '*' } } })
    expect(result.trace.parse.filter(event => event.kind === 'node' && event.node.kind === 'binary').map(event =>
      event.kind === 'node' && event.node.kind === 'binary' ? event.node.operator : null)).toEqual(['*', '+'])
    expect(result.trace.parse[0]).toMatchObject({ kind: 'rule', action: 'enter', rule: 'program' })
  })

  it.each([
    ['', 'parse', /end of input/], ['/* unfinished', 'lex', /Unterminated/],
    ['int main(){ return 0x12; }', 'lex', /decimal integer/],
    ['#include <stdio.h>', 'lex', /Unsupported character/],
    ['int main(){ int x = ; }', 'parse', /Expected an integer/],
    ['int main(){ return 2147483648; }', 'parse', /exceeds 2147483647/],
    ['int main() {return 0;} int main(){}', 'parse', /Expected end of input/],
  ])('stops later phases for invalid source %s', (source, phase, message) => {
    const result = compile(source)
    expect(result.diagnostics[0]).toMatchObject({ phase, message: expect.stringMatching(message) })
    expect(result.trace[phase as 'lex' | 'parse'].at(-1)).toMatchObject({ kind: 'diagnostic' })
    expect(result.bytecode).toEqual([])
  })

  it('bounds source, token count, and nesting', () => {
    expect(compile(' '.repeat(MAX_SOURCE_LENGTH + 1)).diagnostics[0].message).toMatch(/Source exceeds/)
    expect(compile('x '.repeat(MAX_TOKENS + 1)).diagnostics[0].message).toMatch(/Token limit/)
    expect(compile(`int main(){ return ${'('.repeat(100)}1${')'.repeat(100)}; }`).diagnostics[0].message).toMatch(/nesting/)
  })
})

describe('semantic checks', () => {
  it.each([
    ['int x=1; int x=2;', /Duplicate declaration/],
    ['x=1;', /Undeclared/],
    ['int x; return x;', /uninitialized/],
    ['int x=x;', /uninitialized/],
    ['{ int x=1; } return x;', /Undeclared/],
    ['int x; while (0) { x=2; } return x;', /uninitialized/],
    ['int x; if (1) { x=2; } return x;', /uninitialized/],
  ])('rejects %s', (body, message) => {
    const result = compile(`int main(){ ${body} }`)
    expect(result.diagnostics[0]).toMatchObject({ phase: 'semantic', message: expect.stringMatching(message) })
    expect(result.trace.ir).toEqual([])
  })

  it('keeps shadowed bindings distinct and allows initialized paths to merge', () => {
    const source = 'int main(){ int x; if (2) { x=5; } else { return 1; } { int x=9; print(x); } return x; }'
    const result = compile(source)
    expect(result.symbols?.entries.map(symbol => symbol.name)).toEqual(['x', 'x'])
    expect(result.symbols?.entries[0].scopeId).not.toBe(result.symbols?.entries[1].scopeId)
    expect(execute(result.bytecode).final).toMatchObject({ returnValue: 5, output: [9] })
  })
})

describe('IR and stack machine', () => {
  it('generates real temporaries, branch labels and resolved bytecode addresses', () => {
    const result = compile('int main(){ int a=5; if (a>0) { return a + 3; } else { return 2; } }')
    expect(result.completed).toEqual(compilePhases)
    expect(result.ir.map(formatIr)).toContain('t1 = s0 + 3')
    expect(result.ir.map(formatIr)).toContain('ifz t0 goto L0')
    const jump = result.bytecode.find(instruction => instruction.op === 'JZ')
    expect(jump?.op === 'JZ' && result.bytecode[jump.arg]).toMatchObject({ op: 'PUSH', arg: 2 })
    expect(execute(result.bytecode).final.returnValue).toBe(8)
  })

  it('folds constants without removing runtime arithmetic faults or changing observations', () => {
    for (const source of [
      ...examples.map(example => example.source),
      'int main(){ print(3+4); return 1/0; }',
      'int main(){ while (1) { print(3+4); } }',
    ]) {
      const result = compile(source)
      if (!result.bytecode.length) continue
      const original = execute(lower(result.ir, () => undefined)).final
      const optimized = execute(result.bytecode).final
      expect(optimized.output).toEqual(original.output)
      expect(optimized.returnValue).toBe(original.returnValue)
      expect(optimized.diagnostic?.message).toBe(original.diagnostic?.message)
    }
    const result = compile('int main(){ return 2 + 3 * 4; }')
    expect(result.optimized.map(formatIr)).toContain('return 14')
    expect(result.trace.optimize.some(event => event.kind === 'rewrite' && event.after !== event.before)).toBe(true)
  })

  it.each([
    ['int a=5; int b=3; return a+b;', 8],
    ['return 2 + 3 * 4;', 14],
    ['return (2 + 3) * 4;', 20],
    ['return -7 / 3;', -2],
    ['return -7 % 3;', -1],
    ['return 2147483647 + 1;', -2147483648],
    ['return 65536 * 65536;', 0],
    ['return 5 > 3 == 1;', 1],
    ['int x; if (0) { x=7; } else { x=9; } return x;', 9],
    ['int x=2; while (x<9) { x=x+2; } return x;', 10],
    ['int x=9;', 0],
  ])('evaluates %s', (body, value) => expect(run(body).final.returnValue).toBe(value))

  it('records immutable stack, scope slot, output and branch changes', () => {
    const execution = run('int n=0; while (n<2) { int step=1; n=n+step; print(n); } return n;')
    const instructions = execution.events.filter(event => event.kind === 'instruction')
    expect(instructions.some(event => event.branch?.taken)).toBe(true)
    expect(instructions.some(event => event.branch?.taken === false)).toBe(true)
    expect(instructions.filter(event => event.instruction.op === 'CLEAR').map(event => event.memoryChange?.slot)).toEqual([1, 1])
    expect(instructions[0].before).toEqual(execution.initial)
    expect(instructions[0].before.memory).toEqual({})
    expect(execution.final.output).toEqual([1, 2])
  })

  it('reports a source-located runtime fault and stops endless programs', () => {
    const division = run('int d=0; return 7/d;')
    expect(division.final).toMatchObject({ status: 'error', diagnostic: { message: 'Division by zero.', span: { start: { line: 1 } } } })
    const endless = run('while (1) {}')
    expect(endless.final.status).toBe('error')
    expect(endless.events).toHaveLength(MAX_INSTRUCTIONS + 1)
    expect(endless.events.at(-1)?.detail).toContain('Instruction limit')
  })

  it('produces identical traces for identical builds and VM runs', () => {
    const source = examples[3].source
    expect(compile(source)).toEqual(compile(source))
    const { bytecode } = compile(source)
    expect(execute(bytecode)).toEqual(execute(bytecode))
  })
})
