import type { EventItem } from '../types/index.ts'

export interface EventCardProps {
  event: EventItem
  onBookClick?: (event: EventItem) => void
}

export function EventCard(_props: EventCardProps) {
  void _props
  return null
}
