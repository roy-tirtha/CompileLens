import { fail } from './diagnostics'
import type { EmitTrace, Position, Span, Token, TokenKind } from './model'

export const MAX_SOURCE_LENGTH = 12_000
export const MAX_TOKENS = 1_200

const keywords = new Set(['int', 'if', 'else', 'while', 'return', 'print'])
const pairs = new Set(['==', '!=', '<=', '>='])
const letters = /[a-zA-Z_]/
const word = /[a-zA-Z_0-9]/
const digit = /[0-9]/

export function lex(source: string, tokens: Token[], emit: EmitTrace) {
  let offset = 0
  let line = 1
  let column = 1
  const position = (): Position => ({ offset, line, column })
  const peek = () => source[offset] ?? ''
  const advance = () => {
    const ch = source[offset++]
    if (ch === '\r' || (ch === '\n' && source[offset - 2] !== '\r')) {
      line++
      column = 1
    } else if (ch !== '\n') {
      column++
    }
  }
  const spanFrom = (start: Position): Span => ({ start, end: position() })
  const scan = (start: Position, detail: string) => {
    const span = spanFrom(start)
    emit({ phase: 'lex', kind: 'scan', span, text: source.slice(start.offset, offset), detail })
  }

  if (source.length > MAX_SOURCE_LENGTH) fail('lex', spanFrom(position()), `Source exceeds ${MAX_SOURCE_LENGTH} UTF-16 units.`)

  while (offset < source.length) {
    const start = position()
    const ch = peek()
    if (/\s/.test(ch)) {
      do { advance() } while (/\s/.test(peek()) && offset < source.length)
      scan(start, 'Skipped whitespace.')
      continue
    }
    if (source.startsWith('//', offset)) {
      while (offset < source.length && peek() !== '\n' && peek() !== '\r') advance()
      scan(start, 'Skipped a line comment.')
      continue
    }
    if (source.startsWith('/*', offset)) {
      advance()
      advance()
      while (offset < source.length && !source.startsWith('*/', offset)) advance()
      if (offset === source.length) fail('lex', spanFrom(start), 'Unterminated block comment.')
      advance()
      advance()
      scan(start, 'Skipped a block comment.')
      continue
    }

    let kind: TokenKind
    if (letters.test(ch)) {
      do { advance() } while (word.test(peek()))
      kind = keywords.has(source.slice(start.offset, offset)) ? 'keyword' : 'identifier'
    } else if (digit.test(ch)) {
      do { advance() } while (digit.test(peek()))
      if (letters.test(peek())) {
        while (word.test(peek())) advance()
        fail('lex', spanFrom(start), 'Expected a decimal integer literal.')
      }
      kind = 'integer'
    } else if (pairs.has(source.slice(offset, offset + 2))) {
      advance()
      advance()
      kind = 'operator'
    } else {
      advance()
      if ('+-*/%=<>'.includes(ch)) kind = 'operator'
      else if ('{}();'.includes(ch)) kind = 'delimiter'
      else fail('lex', spanFrom(start), `Unsupported character ${JSON.stringify(ch)}.`)
    }
    scan(start, 'Scanned the next lexeme.')
    const span = spanFrom(start)
    if (tokens.length >= MAX_TOKENS) fail('lex', span, `Token limit (${MAX_TOKENS}) exceeded.`)
    const token = { id: tokens.length, kind, lexeme: source.slice(start.offset, offset), span }
    tokens.push(token)
    emit({ phase: 'lex', kind: 'token', span, token, detail: `Emitted ${kind} ${JSON.stringify(token.lexeme)}.` })
  }
  const eof: Token = { id: tokens.length, kind: 'eof', lexeme: '', span: spanFrom(position()) }
  tokens.push(eof)
  emit({ phase: 'lex', kind: 'token', span: eof.span, token: eof, detail: 'Reached the end of the source.' })
}
