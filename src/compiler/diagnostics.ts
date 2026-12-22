import type { CompileDiagnostic, CompilePhase, Span } from './model'

export class CompileFault extends Error {
  constructor(readonly diagnostic: CompileDiagnostic) {
    super(diagnostic.message)
  }
}

export function fail(phase: CompilePhase, span: Span, message: string): never {
  throw new CompileFault({ phase, span, message })
}
