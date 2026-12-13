import type { EventItem, EventStatus } from '../types/index.ts'

export function deriveEventStatus(event: EventItem, now: Date = new Date()): EventStatus {
  const start = new Date(event.dateTime)
  const end = new Date(event.endsAt)

  if (now >= end) {
    return 'Ended'
  }
  if (now >= start) {
    return 'Started'
  }
  if (event.availableSeats <= 0) {
    return 'Full'
  }

  return 'Available'
}
