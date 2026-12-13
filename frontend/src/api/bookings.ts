import type { BookingItem } from '../types/index.ts'

export const bookingsApi = {
  async bookEvent(_eventId: string, _tickets: number): Promise<BookingItem> {
    void _eventId
    void _tickets
    throw new Error('Not implemented')
  },
}
