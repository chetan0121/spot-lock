import type { EventItem, EventStatus } from '../types/index.ts'

export function deriveEventStatus(_event: EventItem, _now: Date = new Date()): EventStatus {
  void _event
  void _now
  return 'Available'
}
