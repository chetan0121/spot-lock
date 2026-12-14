import { describe, expect, it } from 'vitest'
import { generateDemoEvents } from '../../src/modules/admin/demo-events.generator.ts'
import {
  MAX_POSSIBLE_TOTAL_SEATS,
  MAX_TICKET_PRICE_PAISE_PER_BOOKING,
} from '../../src/modules/events/event-limits.ts'

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000

function getIstHour(date: Date): number {
  return new Date(date.getTime() + IST_OFFSET_MS).getUTCHours()
}

describe('generateDemoEvents', () => {
  it('generates a minimal Indian/IST demo dataset covering all statuses, categories, and DB constraints', () => {
    const now = new Date('2026-12-14T10:15:00.000Z') // 15:45 IST
    const events = generateDemoEvents(now)

    expect(events.length).toBeGreaterThanOrEqual(8)
    expect(events.length).toBeLessThanOrEqual(14)

    const codes = new Set(events.map(e => e.eventCode))
    expect(codes.size).toBe(events.length)

    for (const event of events) {
      expect(event.ticketPrice).toBeGreaterThanOrEqual(0)
      expect(event.ticketPrice).toBeLessThanOrEqual(MAX_TICKET_PRICE_PAISE_PER_BOOKING)
      expect(event.totalSeats).toBeGreaterThanOrEqual(1)
      expect(event.totalSeats).toBeLessThanOrEqual(MAX_POSSIBLE_TOTAL_SEATS)
      expect(event.availableSeats).toBeGreaterThanOrEqual(0)
      expect(event.availableSeats).toBeLessThanOrEqual(event.totalSeats)
      expect(event.endsAt.getTime()).toBeGreaterThan(event.dateTime.getTime())
    }

    const categories = new Set(events.map(e => e.category))
    expect(categories).toEqual(
      new Set(['Concert', 'Conference', 'Sports', 'Theatre', 'Music', 'Workshop', 'Other'])
    )

    const statuses = new Set(
      events.map(e => {
        if (e.endsAt <= now) return 'Ended'
        if (e.dateTime <= now) return 'Started'
        if (e.availableSeats === 0) return 'Full'
        return 'Available'
      })
    )
    expect(statuses).toEqual(new Set(['Available', 'Full', 'Started', 'Ended']))

    const allVenues = events.map(e => e.venue).join(' | ')
    expect(allVenues).toContain('Ahmedabad')
    expect(allVenues).toContain('Vadodara')

    const nightConcert = events.find(
      e =>
        e.category === 'Concert' && (getIstHour(e.dateTime) >= 21 || getIstHour(e.dateTime) < 3)
    )
    expect(nightConcert).toBeDefined()
  })
})
