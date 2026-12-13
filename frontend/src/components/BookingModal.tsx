import type { BookingItem, EventItem } from '../types/index.ts'

export interface BookingModalProps {
  event: EventItem
  onClose: () => void
  onBooked: (booking: BookingItem) => void
}

export function BookingModal(_props: BookingModalProps) {
  void _props
  return null
}
