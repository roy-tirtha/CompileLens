export type BinaryRepresentation = {
  decimal: number
  unsigned: number
  binary: string
  bytes: [string, string, string, string]
  hex: string
  negative: boolean
}

export function formatBinary32(value: number): BinaryRepresentation {
  const decimal = value | 0
  const unsigned = decimal >>> 0
  const bits = unsigned.toString(2).padStart(32, '0')
  const bytes: [string, string, string, string] = [
    bits.slice(0, 8),
    bits.slice(8, 16),
    bits.slice(16, 24),
    bits.slice(24, 32),
  ]
  const hex = `0x${unsigned.toString(16).toUpperCase().padStart(8, '0')}`
  return {
    decimal,
    unsigned,
    binary: bytes.join(' '),
    bytes,
    hex,
    negative: decimal < 0,
  }
}
