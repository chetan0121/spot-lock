import { apiClient } from './client.ts'

export type ResetEventsResponse = {
  deletedBookings: number
  deletedEvents: number
}

export type SeedDemoEventsResponse = {
  createdEvents: number
}

export const adminApi = {
  async resetEvents(): Promise<ResetEventsResponse> {
    const { data } = await apiClient.post<ResetEventsResponse>('/admin/events/reset')
    return data
  },

  async seedDemoEvents(): Promise<SeedDemoEventsResponse> {
    const { data } = await apiClient.post<SeedDemoEventsResponse>('/admin/events/demo')
    return data
  },
}
