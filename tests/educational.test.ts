import { describe, expect, it } from 'vitest'
import { formatBinary32 } from '../src/app/binary'
import { guideForDiagnostic } from '../src/app/explanations'

describe('32-bit binary integer formatting', () => {
  it('formats positive integers into four byte groups', () => {
    expect(formatBinary32(5)).toMatchObject({
      decimal: 5,
      binary: '00000000 00000000 00000000 00000101',
      hex: '0x00000005',
      negative: false,
    })
    expect(formatBinary32(8)).toMatchObject({
      decimal: 8,
      binary: '00000000 00000000 00000000 00001000',
      hex: '0x00000008',
      negative: false,
    })
    expect(formatBinary32(0).binary).toBe('00000000 00000000 00000000 00000000')
  })

  it('uses 32-bit two’s complement for negative integers and wraparound', () => {
    expect(formatBinary32(-1)).toMatchObject({
      decimal: -1,
      binary: '11111111 11111111 11111111 11111111',
      hex: '0xFFFFFFFF',
      negative: true,
    })
    expect(formatBinary32(-8)).toMatchObject({
      decimal: -8,
      binary: '11111111 11111111 11111111 11111000',
      hex: '0xFFFFFFF8',
      negative: true,
    })
    expect(formatBinary32(2147483647 + 1)).toMatchObject({
      decimal: -2147483648,
      binary: '10000000 00000000 00000000 00000000',
      hex: '0x80000000',
      negative: true,
    })
  })
})

describe('beginner diagnostic guidance', () => {
  it('provides plain-English summary and fix suggestions for syntax, semantic, and runtime errors', () => {
    const span = { start: { offset: 0, line: 2, column: 10 }, end: { offset: 1, line: 2, column: 11 } }
    expect(guideForDiagnostic({ phase: 'parse', message: 'Expected an integer or expression.', span }).suggestion)
      .toContain('int x = 0;')
    expect(guideForDiagnostic({ phase: 'semantic', message: 'Variable pending may be uninitialized.', span }).suggestion)
      .toContain('Initialize')
    expect(guideForDiagnostic({ phase: 'execution', message: 'Division by zero.', span }).suggestion)
      .toContain('non-zero')
  })
})
