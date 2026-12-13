import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from '../../src/api/client.ts'
import { EventsPage } from '../../src/pages/EventsPage.tsx'
import type { EventItem } from '../../src/types/index.ts'

vi.mock('../../src/api/client.ts', async importOriginal => {
  const actual = await importOriginal<typeof import('../../src/api/client.ts')>()
  return {
    ...actual,
    apiClient: {
      get: vi.fn(),
      post: vi.fn(),
    },
  }
})

function buildEvent(overrides: Partial<EventItem> = {}): EventItem {
  return {
    id: 'evt-1',
    eventCode: 'TECH-101',
    name: 'React Summit India',
    venue: 'Bengaluru Hall',
    category: 'Tech',
    dateTime: '2026-12-20T12:30:00.000Z',
    endsAt: '2026-12-20T15:30:00.000Z',
    ticketPrice: 49900,
    totalSeats: 100,
    availableSeats: 42,
    ...overrides,
  }
}

describe('EventsPage search and filters', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('searches /api/events/search with filters and multi-select statuses, then resets', async () => {
    const user = userEvent.setup()
    vi.mocked(apiClient.get)
      .mockResolvedValueOnce({ data: { events: [buildEvent()] } })
      .mockResolvedValueOnce({
        data: { events: [buildEvent({ id: 'evt-2', name: 'Jazz Night', venue: 'Mumbai' })] },
      })
      .mockResolvedValueOnce({ data: { events: [buildEvent()] } })

    render(<EventsPage />)

    await waitFor(() => {
      expect(screen.getByText('React Summit India')).toBeInTheDocument()
    })

    await user.type(screen.getByLabelText(/event name/i), 'Jazz')
    await user.type(screen.getByLabelText(/venue/i), 'Mumbai')
    await user.type(screen.getByLabelText(/category/i), 'Music')
    await user.type(screen.getByLabelText(/min price/i), '200')
    await user.type(screen.getByLabelText(/max price/i), '1000')
    await user.click(screen.getByLabelText('Available'))
    await user.click(screen.getByLabelText('Full'))
    await user.click(screen.getByRole('button', { name: /search/i }))

    await waitFor(() => {
      expect(screen.getByText('Jazz Night')).toBeInTheDocument()
    })

    expect(apiClient.get).toHaveBeenNthCalledWith(
      2,
      '/events/search?name=Jazz&venue=Mumbai&category=Music&minPrice=20000&maxPrice=100000&status=Available&status=Full'
    )

    await user.click(screen.getByRole('button', { name: /reset/i }))

    await waitFor(() => {
      expect(screen.getByText('React Summit India')).toBeInTheDocument()
    })
    expect(apiClient.get).toHaveBeenNthCalledWith(3, '/events')
  })
})
