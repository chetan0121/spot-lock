import { apiClient } from './client.ts'
import type { BookingItem } from '../types/index.ts'

interface BookingsListResponse {
  bookings: BookingItem[]
}

interface BookingResponse {
  booking: BookingItem
}

export const bookingsApi = {
  async listMine(): Promise<BookingItem[]> {
    const response = await apiClient.get<BookingsListResponse>('/bookings/me')
    return response.data.bookings
  },
  async bookEvent(eventId: string, tickets: number): Promise<BookingItem> {
    const response = await apiClient.post<BookingResponse>(`/events/${eventId}/book`, {
      tickets,
    })
    return response.data.booking
  },
  async cancelBooking(bookingId: string): Promise<BookingItem> {
    const response = await apiClient.post<BookingResponse>(`/bookings/${bookingId}/cancel`)
    return response.data.booking
  },
}
