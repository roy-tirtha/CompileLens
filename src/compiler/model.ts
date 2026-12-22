export type Position = { offset: number; line: number; column: number }
export type Span = { start: Position; end: Position }
export const cover = (first: Span, last: Span): Span => ({ start: first.start, end: last.end })

export const compilePhases = ['lex', 'parse', 'semantic', 'ir', 'optimize', 'codegen'] as const
export type CompilePhase = (typeof compilePhases)[number]
export type Phase = 'overview' | CompilePhase | 'execution'

export type Diagnostic = { phase: CompilePhase | 'execution'; message: string; span: Span }
export type CompileDiagnostic = Diagnostic & { phase: CompilePhase }
export type TokenKind = 'keyword' | 'identifier' | 'integer' | 'operator' | 'delimiter' | 'eof'
export type Token = { id: number; kind: TokenKind; lexeme: string; span: Span }

export type BinaryOp = '+' | '-' | '*' | '/' | '%' | '<' | '<=' | '>' | '>=' | '==' | '!='
type Node<T extends string> = { id: number; kind: T; span: Span }
export type Identifier = Node<'name'> & { name: string }
export type Expression =
  | (Node<'integer'> & { value: number })
  | Identifier
  | (Node<'unary'> & { operator: '+' | '-'; operand: Expression })
  | (Node<'binary'> & { operator: BinaryOp; left: Expression; right: Expression })
  | (Node<'group'> & { expression: Expression })

export type Block = Node<'block'> & { statements: Statement[] }
export type Statement =
  | Block
  | (Node<'declare'> & { name: Identifier; initializer?: Expression })
  | (Node<'assign'> & { name: Identifier; value: Expression })
  | (Node<'if'> & { test: Expression; consequent: Block; alternate?: Block })
  | (Node<'while'> & { test: Expression; body: Block })
  | (Node<'print' | 'return'> & { value: Expression })
export type Program = Node<'program'> & { body: Block }
export type AstNode = Program | Statement | Expression

export type SymbolEntry = { id: number; name: string; scopeId: number; span: Span }
export type Scope = { id: number; parentId?: number; depth: number }
export type Symbols = { scopes: Scope[]; entries: SymbolEntry[]; bindings: Map<number, number>; blocks: Map<number, number> }

export type Operand = { kind: 'constant' | 'temp' | 'slot'; value: number }
export type IR = { id: number; span: Span } & (
  | { op: 'copy'; target: Operand; value: Operand; folded?: true }
  | { op: 'binary'; target: Operand; operator: BinaryOp; left: Operand; right: Operand }
  | { op: 'declare' | 'clear'; slot: number }
  | { op: 'label' | 'jump'; label: number }
  | { op: 'jz'; value: Operand; label: number }
  | { op: 'print' | 'return'; value: Operand }
)

export type Instruction = { span: Span; irId: number; ticks?: number } & (
  | { op: 'PUSH' | 'LOAD' | 'STORE' | 'DECLARE' | 'CLEAR' | 'JMP' | 'JZ'; arg: number }
  | { op: 'BIN'; arg: BinaryOp }
  | { op: 'PRINT' | 'RET' }
)

export type VmState = {
  pc: number
  stack: readonly number[]
  memory: Readonly<Record<number, number | null>>
  output: readonly number[]
  status: 'ready' | 'running' | 'returned' | 'error'
  returnValue?: number
  diagnostic?: Diagnostic
}

type Event<P extends CompilePhase | 'execution', K extends string> = {
  id: number; phase: P; kind: K; span: Span; detail: string
}
export type TraceEvent =
  | (Event<'lex', 'scan'> & { text: string })
  | (Event<'lex', 'token'> & { token: Token })
  | (Event<'parse', 'rule'> & { rule: string; action: 'enter' | 'exit'; token: Token })
  | (Event<'parse', 'node'> & { node: AstNode })
  | (Event<'semantic', 'scope'> & { scope: Scope; action: 'enter' | 'exit' })
  | (Event<'semantic', 'declare' | 'lookup'> & { name: string; scopeId: number; symbol?: SymbolEntry; initialized?: boolean })
  | (Event<'ir', 'emit'> & { instruction: IR })
  | (Event<'optimize', 'rewrite'> & { before: IR; after: IR })
  | (Event<'codegen', 'translate'> & { ir: IR; instructions: Instruction[]; address: number })
  | (Event<'execution', 'instruction'> & {
    instruction: Instruction; before: VmState; after: VmState
    branch?: { taken: boolean; target: number }
    memoryChange?: { slot: number; previous?: number | null; current?: number | null }
  })
  | (Event<CompilePhase | 'execution', 'diagnostic'> & { diagnostic: Diagnostic })

type WithoutId<T> = T extends { id: number } ? Omit<T, 'id'> : never
export type EmitTrace = (event: WithoutId<TraceEvent>) => void

export type Compilation = {
  tokens: Token[]
  ast?: Program
  symbols?: Symbols
  ir: IR[]
  optimized: IR[]
  bytecode: Instruction[]
  trace: Record<CompilePhase, TraceEvent[]>
  diagnostics: CompileDiagnostic[]
  completed: CompilePhase[]
}
