import { apiClient } from './client.ts'
import type { BookingItem } from '../types/index.ts'

interface BookingResponse {
  booking: BookingItem
}

export const bookingsApi = {
  async listMine(): Promise<BookingItem[]> {
    return []
  },
  async bookEvent(eventId: string, tickets: number): Promise<BookingItem> {
    const response = await apiClient.post<BookingResponse>(`/events/${eventId}/book`, {
      tickets,
    })
    return response.data.booking
  },
}
