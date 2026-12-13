import { apiClient } from './client.ts'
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

interface EventsResponse {
  events: EventItem[]
}

export function buildEventSearchParams(filters: EventSearchFilters): URLSearchParams {
  const params = new URLSearchParams()

  if (filters.name?.trim()) params.set('name', filters.name.trim())
  if (filters.venue?.trim()) params.set('venue', filters.venue.trim())
  if (filters.category?.trim()) params.set('category', filters.category.trim())
  if (filters.startDate) params.set('startDate', filters.startDate)
  if (filters.endDate) params.set('endDate', filters.endDate)
  if (filters.minPrice !== undefined) params.set('minPrice', String(filters.minPrice))
  if (filters.maxPrice !== undefined) params.set('maxPrice', String(filters.maxPrice))

  for (const status of filters.status ?? []) {
    params.append('status', status)
  }

  return params
}

export const eventsApi = {
  async listUpcoming(): Promise<EventItem[]> {
    const response = await apiClient.get<EventsResponse>('/events')
    return response.data.events
  },
  async searchEvents(filters: EventSearchFilters): Promise<EventItem[]> {
    const params = buildEventSearchParams(filters)
    const query = params.toString()
    const url = query ? `/events/search?${query}` : '/events/search'
    const response = await apiClient.get<EventsResponse>(url)
    return response.data.events
  },
}
