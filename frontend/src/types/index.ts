export type UserRole = 'user' | 'admin'

export const MAX_TICKET_PRICE_PAISE_PER_BOOKING = 10_000_000
export const MAX_TICKETS_PER_BOOKING = 200
export const MAX_BOOKING_TOTAL_PAISE = 2_000_000_000
export const MAX_POSSIBLE_TOTAL_SEATS = 1_000_000

export const EVENT_CATEGORIES = [
  'Concert',
  'Conference',
  'Sports',
  'Theatre',
  'Music',
  'Workshop',
  'Other',
] as const

export type EventCategory = (typeof EVENT_CATEGORIES)[number]

export interface AuthUser {
  id?: string
  name: string
  email?: string
  role: UserRole
}

export type EventStatus = 'Available' | 'Full' | 'Started' | 'Ended'

export interface EventItem {
  id: string
  eventCode: string
  name: string
  venue: string
  category: string
  dateTime: string
  endsAt: string
  ticketPrice: number
  totalSeats: number
  availableSeats: number
}

export type BookingStatus = 'confirmed' | 'cancelled'

export interface BookingEventSummary {
  id: string
  eventCode: string
  name: string
  venue: string
  category: string
  dateTime: string
  endsAt: string
  ticketPrice: number
}

export interface BookingItem {
  id: string
  userId: string
  eventId: string
  tickets: number
  totalPrice: number
  status: BookingStatus
  createdAt: string
  event?: BookingEventSummary
}
