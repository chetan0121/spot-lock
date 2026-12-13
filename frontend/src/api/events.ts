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

export interface CreateEventPayload {
  eventCode: string
  name: string
  venue: string
  category: string
  dateTime: string
  endsAt: string
  ticketPrice: number
  totalSeats: number
}

export type UpdateEventPayload = Omit<CreateEventPayload, 'totalSeats'>

interface EventsResponse {
  events: EventItem[]
}

interface EventResponse {
  event: EventItem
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
  async createEvent(_payload: CreateEventPayload): Promise<EventItem> {
    void _payload
    throw new Error('Not implemented')
  },
  async updateEvent(_eventId: string, _payload: UpdateEventPayload): Promise<EventItem> {
    void _eventId
    void _payload
    throw new Error('Not implemented')
  },
  async deleteEvent(_eventId: string): Promise<void> {
    void _eventId
    throw new Error('Not implemented')
  },
  async addSeats(_eventId: string, _seats: number): Promise<EventItem> {
    void _eventId
    void _seats
    throw new Error('Not implemented')
  },
}
