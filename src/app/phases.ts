import type { Phase } from '../compiler/model'

export const phases = {
  overview: { title: 'Compiler pipeline', tab: 'Overview', color: 'sage', detail: 'Follow your Tiny C program from source text to instructions that the virtual machine can execute.' },
  lex: { title: 'Lexical analysis', tab: 'Lexer', color: 'ochre', detail: 'The lexer scans characters and groups them into tokens with exact positions in the source.' },
  parse: { title: 'Syntax analysis', tab: 'Parser', color: 'lavender', detail: 'The parser builds an abstract syntax tree. Indentation helps humans read code, but the grammar determines the tree.' },
  semantic: { title: 'Semantic analysis', tab: 'Semantics', color: 'teal', detail: 'The analyzer resolves names in lexical scopes and checks that a variable is initialized on every reachable path before use.' },
  ir: { title: 'Intermediate representation', tab: 'IR', color: 'ochre', detail: 'Three-address instructions express each operation and control-flow decision with explicit operands and labels.' },
  optimize: { title: 'Optimization', tab: 'Optimize', color: 'teal', detail: 'Constant folding replaces known arithmetic with its result while preserving faults and observable behavior.' },
  codegen: { title: 'Bytecode generation', tab: 'Bytecode', color: 'blue', detail: 'Lowering expands each IR instruction into the operations supported by the CompileLens stack machine.' },
  execution: { title: 'Execution lab', tab: 'Execute', color: 'blue', detail: 'Step through bytecode and inspect the live operand stack, variable memory, branch decisions and console output.' },
} satisfies Record<Phase, { title: string; tab: string; color: string; detail: string }>

export const phaseOrder = Object.keys(phases) as Phase[]
