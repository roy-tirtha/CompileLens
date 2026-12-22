import { fail } from './diagnostics'
import type { Block, EmitTrace, Expression, Identifier, Program, Scope, Statement, SymbolEntry, Symbols } from './model'

type Frame = { scope: Scope; names: Map<string, SymbolEntry> }
type Flow = { initialized: Set<number>; fallsThrough: boolean }

export function analyze(program: Program, emit: EmitTrace): Symbols {
  const symbols: Symbols = { scopes: [], entries: [], bindings: new Map(), blocks: new Map() }
  const frames: Frame[] = []
  const current = () => frames[frames.length - 1]

  function resolve(node: Identifier, initialized: Set<number>, reading: boolean) {
    let symbol: SymbolEntry | undefined
    for (let i = frames.length - 1; i >= 0 && !symbol; i--) symbol = frames[i].names.get(node.name)
    const ready = symbol ? initialized.has(symbol.id) : false
    emit({
      phase: 'semantic', kind: 'lookup', name: node.name, span: node.span, scopeId: current().scope.id, symbol,
      initialized: ready,
      detail: symbol ? `Resolved '${node.name}' to scope #${symbol.scopeId}, slot #${symbol.id}.` : `No declaration found for '${node.name}'.`,
    })
    if (!symbol) fail('semantic', node.span, `Undeclared variable '${node.name}'.`)
    if (reading && !ready) fail('semantic', node.span, `Variable '${node.name}' may be uninitialized.`)
    symbols.bindings.set(node.id, symbol.id)
    return symbol.id
  }

  function expression(node: Expression, initialized: Set<number>) {
    switch (node.kind) {
      case 'name': resolve(node, initialized, true); break
      case 'group': expression(node.expression, initialized); break
      case 'unary': expression(node.operand, initialized); break
      case 'binary': expression(node.left, initialized); expression(node.right, initialized); break
      case 'integer': break
    }
  }

  function statement(node: Statement, initialized: Set<number>): Flow {
    switch (node.kind) {
      case 'block': return block(node, initialized)
      case 'declare': {
        const { scope, names } = current()
        const { name, span } = node.name
        if (names.has(name)) fail('semantic', span, `Duplicate declaration of '${name}' in this scope.`)
        const symbol = { id: symbols.entries.length, name, scopeId: scope.id, span }
        symbols.entries.push(symbol)
        names.set(name, symbol)
        symbols.bindings.set(node.name.id, symbol.id)
        emit({ phase: 'semantic', kind: 'declare', name, scopeId: scope.id, span, symbol, detail: `Declared '${name}' in scope #${scope.id}.` })
        if (node.initializer) {
          expression(node.initializer, initialized)
          initialized.add(symbol.id)
        }
        break
      }
      case 'assign': {
        const target = resolve(node.name, initialized, false)
        expression(node.value, initialized)
        initialized.add(target)
        break
      }
      case 'if': {
        expression(node.test, initialized)
        const yes = block(node.consequent, initialized)
        const no = node.alternate ? block(node.alternate, initialized) : { initialized, fallsThrough: true }
        if (!yes.fallsThrough) return no
        if (!no.fallsThrough) return yes
        return { initialized: new Set([...yes.initialized].filter(slot => no.initialized.has(slot))), fallsThrough: true }
      }
      case 'while':
        expression(node.test, initialized)
        block(node.body, initialized)
        break
      case 'print': expression(node.value, initialized); break
      case 'return':
        expression(node.value, initialized)
        return { initialized, fallsThrough: false }
    }
    return { initialized, fallsThrough: true }
  }

  function block(node: Block, input: Set<number>): Flow {
    const scope: Scope = { id: symbols.scopes.length, parentId: frames.at(-1)?.scope.id, depth: frames.length }
    const frame = { scope, names: new Map<string, SymbolEntry>() }
    symbols.scopes.push(scope)
    symbols.blocks.set(node.id, scope.id)
    frames.push(frame)
    emit({ phase: 'semantic', kind: 'scope', action: 'enter', scope, span: node.span, detail: `Entered lexical scope #${scope.id}.` })
    let flow = { initialized: new Set(input), fallsThrough: true }
    for (const child of node.statements) {
      const next = statement(child, flow.initialized)
      flow = { initialized: next.initialized, fallsThrough: flow.fallsThrough && next.fallsThrough }
    }
    for (const entry of frame.names.values()) flow.initialized.delete(entry.id)
    frames.pop()
    emit({ phase: 'semantic', kind: 'scope', action: 'exit', scope, span: node.span, detail: `Exited lexical scope #${scope.id}.` })
    return flow
  }

  block(program.body, new Set())
  return symbols
}
