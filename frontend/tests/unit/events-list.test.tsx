import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from '../../src/api/client.ts'
import { EventCard } from '../../src/components/EventCard.tsx'
import { EventsPage } from '../../src/pages/EventsPage.tsx'
import type { EventItem } from '../../src/types/index.ts'
import { deriveEventStatus } from '../../src/utils/eventStatus.ts'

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

describe('deriveEventStatus', () => {
  const now = new Date('2026-12-20T10:00:00.000Z')

  it('derives Available, Full, Started, and Ended from dates and seats', () => {
    expect(deriveEventStatus(buildEvent({ availableSeats: 10 }), now)).toBe('Available')
    expect(deriveEventStatus(buildEvent({ availableSeats: 0 }), now)).toBe('Full')
    expect(
      deriveEventStatus(
        buildEvent({
          dateTime: '2026-12-20T09:00:00.000Z',
          endsAt: '2026-12-20T11:00:00.000Z',
        }),
        now
      )
    ).toBe('Started')
    expect(
      deriveEventStatus(
        buildEvent({
          dateTime: '2026-12-20T07:00:00.000Z',
          endsAt: '2026-12-20T09:30:00.000Z',
        }),
        now
      )
    ).toBe('Ended')
  })
})

describe('EventsPage upcoming list', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('fetches and renders upcoming events from GET /api/events', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: { events: [buildEvent()] },
    })

    render(<EventsPage />)
    expect(screen.getByText(/loading events/i)).toBeInTheDocument()

    await waitFor(() => {
      expect(screen.getByText('React Summit India')).toBeInTheDocument()
    })
    expect(screen.getByText(/showing upcoming events/i)).toBeInTheDocument()
    expect(screen.getByText(/1 event/i)).toBeInTheDocument()
    expect(apiClient.get).toHaveBeenCalledWith('/events')
    expect(screen.getByText(/TECH-101/)).toBeInTheDocument()
    expect(screen.getByText(/Bengaluru Hall/)).toBeInTheDocument()
    expect(screen.getByText(/₹499.00/)).toBeInTheDocument()
    expect(screen.getByText(/42 \/ 100 seats left/i)).toBeInTheDocument()
  })

  it('renders empty state when no upcoming events exist', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: { events: [] } })

    render(<EventsPage />)

    await waitFor(() => {
      expect(screen.getByText(/no events found/i)).toBeInTheDocument()
    })
  })

  it('renders error message when loading upcoming events fails and allows dismissing it', async () => {
    const user = userEvent.setup()
    vi.mocked(apiClient.get).mockRejectedValueOnce(new Error('Server unavailable'))

    render(<EventsPage />)

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/unable to load events/i)
    })

    await user.click(screen.getByRole('button', { name: /dismiss error/i }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows a Refresh button on load error and retries fetching events', async () => {
    const user = userEvent.setup()
    vi.mocked(apiClient.get)
      .mockRejectedValueOnce(new Error('Server unavailable'))
      .mockResolvedValueOnce({ data: { events: [buildEvent()] } })

    render(<EventsPage />)

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/unable to load events/i)
    })

    await user.click(screen.getByRole('button', { name: /refresh/i }))

    await waitFor(() => {
      expect(screen.getByText('React Summit India')).toBeInTheDocument()
    })
  })

  it('keeps existing events visible on failed search and ignores stale initial responses', async () => {
    const user = userEvent.setup()
    let resolveInitial!: (value: { data: { events: EventItem[] } }) => void
    const initialPromise = new Promise<{ data: { events: EventItem[] } }>(resolve => {
      resolveInitial = resolve
    })

    const searchEvent = buildEvent({ id: 'evt-search', name: 'Search Result Event' })
    vi.mocked(apiClient.get)
      .mockReturnValueOnce(initialPromise as never)
      .mockResolvedValueOnce({ data: { events: [searchEvent] } })
      .mockRejectedValueOnce(new Error('Search failed'))

    render(<EventsPage />)

    await user.type(screen.getByLabelText(/event name/i), 'Search')
    await user.click(screen.getByRole('button', { name: /^search$/i }))

    await waitFor(() => {
      expect(screen.getByText('Search Result Event')).toBeInTheDocument()
    })

    // Stale initial response resolves after search — must not overwrite search results
    resolveInitial({ data: { events: [buildEvent({ id: 'evt-stale', name: 'Stale Event' })] } })
    await waitFor(() => {
      expect(screen.queryByText('Stale Event')).not.toBeInTheDocument()
    })
    expect(screen.getByText('Search Result Event')).toBeInTheDocument()

    // Failed subsequent search keeps existing events visible
    await user.click(screen.getByRole('button', { name: /^search$/i }))
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/unable to search events/i)
    })
    expect(screen.getByText('Search Result Event')).toBeInTheDocument()
  })

  it('updates EventCard status from Available to Started when the live clock ticks past start time', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-14T10:00:00.000Z'))

    const event = buildEvent({
      dateTime: '2026-12-14T10:00:10.000Z',
      endsAt: '2026-12-14T12:00:00.000Z',
    })

    render(<EventCard event={event} />)
    expect(screen.getByText('Available')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(30_000)
    })

    expect(screen.getByText('Started')).toBeInTheDocument()
    vi.useRealTimers()
  })
})
