import type { Diagnostic, Span } from './model'

export class CompileFault extends Error {
  constructor(readonly diagnostic: Diagnostic) {
    super(diagnostic.message)
  }
}

export function fail(phase: Diagnostic['phase'], span: Span, message: string): never {
  throw new CompileFault({ phase, span, message })
}
