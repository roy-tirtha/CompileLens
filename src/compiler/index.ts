import { lower } from './codegen'
import { CompileFault } from './diagnostics'
import { generateIr, optimize } from './ir'
import { lex } from './lexer'
import { compilePhases, type Compilation, type EmitTrace } from './model'
import { Parser } from './parser'
import { analyze } from './semantic'

export function compile(source: string): Compilation {
  const result: Compilation = {
    tokens: [], ir: [], optimized: [], bytecode: [], completed: [], diagnostics: [],
    trace: { lex: [], parse: [], semantic: [], ir: [], optimize: [], codegen: [] },
  }
  let eventId = 0
  const emit: EmitTrace = event => {
    if (event.phase !== 'execution') result.trace[event.phase].push({ ...event, id: eventId++ })
  }

  try {
    for (const phase of compilePhases) {
      switch (phase) {
        case 'lex': lex(source, result.tokens, emit); break
        case 'parse': result.ast = new Parser(result.tokens, emit).parse(); break
        case 'semantic': result.symbols = analyze(result.ast!, emit); break
        case 'ir': result.ir = generateIr(result.ast!, result.symbols!, emit); break
        case 'optimize': result.optimized = optimize(result.ir, emit); break
        case 'codegen': result.bytecode = lower(result.optimized, emit); break
      }
      result.completed.push(phase)
    }
  } catch (error) {
    if (!(error instanceof CompileFault)) throw error
    const diagnostic = error.diagnostic
    result.diagnostics.push(diagnostic)
    emit({ phase: diagnostic.phase, kind: 'diagnostic', span: diagnostic.span, detail: diagnostic.message, diagnostic })
  }
  return result
}
