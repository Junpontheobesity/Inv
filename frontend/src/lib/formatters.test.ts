import { describe, expect, it } from 'vitest'
import { formatCurrency } from './formatters'

describe('formatCurrency', () => {
  it('formats currency with thousands separators and two decimals by default', () => {
    expect(formatCurrency('1234.5')).toBe('$1,234.50')
    expect(formatCurrency('18500.00')).toBe('$18,500.00')
    expect(formatCurrency(0)).toBe('$0.00')
  })

  it('formats whole dollars with thousands separators when decimals is 0', () => {
    expect(formatCurrency('1234.56', 0)).toBe('$1,235')
    expect(formatCurrency('18500.00', 0)).toBe('$18,500')
    expect(formatCurrency(987654, 0)).toBe('$987,654')
  })

  it('falls back safely on non-finite input', () => {
    expect(formatCurrency('not-a-number')).toBe('$not-a-number')
  })
})
