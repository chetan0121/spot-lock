import { describe, expect, it } from 'vitest'
import {
  formatIstDateTime,
  formatPaiseToInr,
  toIstInputValue,
  toIstIsoString,
} from '../../src/utils/format.ts'

describe('formatPaiseToInr', () => {
  it('formats integer paise as INR currency with two decimals', () => {
    expect(formatPaiseToInr(0)).toBe('₹0.00')
    expect(formatPaiseToInr(49900)).toBe('₹499.00')
    expect(formatPaiseToInr(125050)).toBe('₹1,250.50')
  })
})

describe('formatIstDateTime', () => {
  it('formats UTC ISO timestamps in Asia/Kolkata (IST) timezone', () => {
    // 2026-12-20T12:30:00Z is 2026-12-20 18:00 IST (UTC+05:30)
    const formatted = formatIstDateTime('2026-12-20T12:30:00.000Z')
    expect(formatted).toContain('20 Dec 2026')
    expect(formatted).toContain('6:00')
    expect(formatted).toContain('IST')
  })
})

describe('toIstInputValue and toIstIsoString', () => {
  it('formats midnight IST as 00:00 and converts local input back to IST ISO string', () => {
    expect(toIstInputValue('2026-12-13T18:30:00.000Z')).toBe('2026-12-14T00:00')
    expect(toIstIsoString('2026-12-14T00:00')).toBe('2026-12-14T00:00:00+05:30')
  })
})
