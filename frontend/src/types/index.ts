export type UserRole = 'user' | 'admin'

export interface AuthUser {
  id?: string
  name: string
  email?: string
  role: UserRole
}

export type EventStatus = 'Available' | 'Full' | 'Started' | 'Done'

export interface EventItem {
  id: string
  code: string
  name: string
  venue: string
  category: string
  dateTime: string
  endsAt: string
  ticketPrice: number
  totalSeats: number
  availableSeats: number
  status: EventStatus
}

export type BookingStatus = 'confirmed' | 'cancelled'

export interface BookingItem {
  id: string
  eventId: string
  tickets: number
  totalPrice: number
  status: BookingStatus
  createdAt: string
  event: EventItem
}
