import type { EventItem, EventStatus } from '../types/index.ts'

export interface EventSearchFilters {
  name?: string
  venue?: string
  category?: string
  startDate?: string
  endDate?: string
  minPrice?: number
  maxPrice?: number
  status?: EventStatus[]
}

export const eventsApi = {
  async listUpcoming(): Promise<EventItem[]> {
    return []
  },
  async searchEvents(_filters: EventSearchFilters): Promise<EventItem[]> {
    void _filters
    return []
  },
}
