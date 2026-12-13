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
    category: 'Conference',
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
    vi.resetAllMocks()
  })

  it('uses Status checklist dropdown (all checked by default), searches, and resets', async () => {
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

    expect(screen.queryByLabelText(/venue/i)).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /filters/i }))
    expect(screen.getByLabelText(/venue/i)).toBeInTheDocument()
    expect(screen.queryByLabelText('Available')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /status: all/i }))
    expect(screen.getByLabelText('Available')).toBeChecked()
    expect(screen.getByLabelText('Full')).toBeChecked()
    expect(screen.getByLabelText('Started')).toBeChecked()
    expect(screen.getByLabelText('Ended')).toBeChecked()
    await user.click(screen.getByLabelText('Started'))
    await user.click(screen.getByLabelText('Ended'))

    await user.type(screen.getByLabelText(/event name/i), 'Jazz')
    await user.type(screen.getByLabelText(/venue/i), 'Mumbai')
    await user.selectOptions(screen.getByLabelText(/category/i), 'Music')
    await user.type(screen.getByLabelText(/min price/i), '200')
    await user.type(screen.getByLabelText(/max price/i), '1000')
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
    expect(apiClient.get).toHaveBeenNthCalledWith(3, '/events/search')
    expect(screen.getByRole('button', { name: /status: all/i })).toBeInTheDocument()
  })

  it('supports date range filters and empty search with all statuses selected', async () => {
    const user = userEvent.setup()
    vi.mocked(apiClient.get)
      .mockResolvedValueOnce({ data: { events: [buildEvent()] } })
      .mockResolvedValueOnce({ data: { events: [] } })
      .mockResolvedValueOnce({ data: { events: [buildEvent()] } })

    render(<EventsPage />)

    await waitFor(() => {
      expect(screen.getByText('React Summit India')).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /filters/i }))
    await user.type(screen.getByLabelText(/from date/i), '2026-12-20')
    await user.type(screen.getByLabelText(/to date/i), '2026-12-21')
    await user.click(screen.getByRole('button', { name: /search/i }))

    await waitFor(() => {
      expect(screen.getByText(/no events found/i)).toBeInTheDocument()
    })

    expect(apiClient.get).toHaveBeenNthCalledWith(
      2,
      '/events/search?startDate=2026-12-20T00%3A00%3A00%2B05%3A30&endDate=2026-12-21T23%3A59%3A59.999%2B05%3A30'
    )

    await user.click(screen.getByRole('button', { name: /reset/i }))
    await waitFor(() => {
      expect(screen.getByText('React Summit India')).toBeInTheDocument()
    })
    expect(apiClient.get).toHaveBeenNthCalledWith(3, '/events/search')

    await user.click(screen.getByRole('button', { name: /search/i }))
    await waitFor(() => {
      expect(apiClient.get).toHaveBeenNthCalledWith(4, '/events/search')
    })
  })

  it('validates date/price ranges and shows Status: Any when no statuses are selected', async () => {
    const user = userEvent.setup()
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: { events: [buildEvent()] } })

    render(<EventsPage />)

    await waitFor(() => {
      expect(screen.getByText('React Summit India')).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /filters/i }))
    await user.type(screen.getByLabelText(/from date/i), '2026-12-25')
    await user.type(screen.getByLabelText(/to date/i), '2026-12-20')
    await user.click(screen.getByRole('button', { name: /search/i }))

    expect(screen.getByRole('alert')).toHaveTextContent(/from date cannot be after to date/i)
    expect(apiClient.get).toHaveBeenCalledTimes(1)

    await user.clear(screen.getByLabelText(/from date/i))
    await user.clear(screen.getByLabelText(/to date/i))
    await user.type(screen.getByLabelText(/min price/i), '1000')
    await user.type(screen.getByLabelText(/max price/i), '500')
    await user.click(screen.getByRole('button', { name: /search/i }))

    expect(screen.getByRole('alert')).toHaveTextContent(/min price cannot exceed max price/i)
    expect(apiClient.get).toHaveBeenCalledTimes(1)

    await user.clear(screen.getByLabelText(/min price/i))
    await user.clear(screen.getByLabelText(/max price/i))
    await user.click(screen.getByRole('button', { name: /status:/i }))
    await user.click(screen.getByLabelText('Available'))
    await user.click(screen.getByLabelText('Full'))
    await user.click(screen.getByLabelText('Started'))
    await user.click(screen.getByLabelText('Ended'))
    expect(screen.getByRole('button', { name: /status: any/i })).toBeInTheDocument()
  })
})
