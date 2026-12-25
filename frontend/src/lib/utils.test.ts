import { describe, expect, it } from 'vitest'
import { positivePage } from './utils'

describe('positivePage', () => {
  it('returns positive integer pages and defaults invalid values to 1', () => {
    expect(positivePage('3')).toBe(3)
    expect(positivePage(null)).toBe(1)
    expect(positivePage('')).toBe(1)
    expect(positivePage('0')).toBe(1)
    expect(positivePage('-2')).toBe(1)
    expect(positivePage('1.5')).toBe(1)
    expect(positivePage('abc')).toBe(1)
    expect(positivePage('Infinity')).toBe(1)
  })
})
