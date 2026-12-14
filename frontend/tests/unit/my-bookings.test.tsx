import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError, AxiosHeaders } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from '../../src/api/client.ts'
import { MyBookingsPage } from '../../src/pages/MyBookingsPage.tsx'
import type { BookingItem } from '../../src/types/index.ts'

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

function buildBooking(overrides: Partial<BookingItem> = {}): BookingItem {
  return {
    id: 'bk-1',
    userId: 'u1',
    eventId: 'evt-1',
    tickets: 2,
    totalPrice: 99800,
    status: 'confirmed',
    createdAt: '2026-12-13T15:00:00.000Z',
    event: {
      id: 'evt-1',
      eventCode: 'TECH-101',
      name: 'React Summit India',
      venue: 'Bengaluru Hall',
      category: 'Tech',
      dateTime: '2099-12-20T12:30:00.000Z',
      endsAt: '2099-12-20T15:30:00.000Z',
      ticketPrice: 49900,
    },
    ...overrides,
  }
}

describe('MyBookingsPage list', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('fetches and renders personal bookings from GET /api/bookings/me', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: { bookings: [buildBooking()] },
    })

    render(<MyBookingsPage />)
    expect(screen.getByText(/loading bookings/i)).toBeInTheDocument()

    await waitFor(() => {
      expect(screen.getByText('React Summit India')).toBeInTheDocument()
    })
    expect(apiClient.get).toHaveBeenCalledWith('/bookings/me')
    expect(screen.getByText(/TECH-101/)).toBeInTheDocument()
    expect(screen.getByText(/Bengaluru Hall/)).toBeInTheDocument()
    expect(screen.getByText(/2 tickets/i)).toBeInTheDocument()
    expect(screen.getByText(/₹998.00/)).toBeInTheDocument()
    expect(screen.getByText('confirmed')).toBeInTheDocument()
  })

  it('renders empty state when user has no bookings', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: { bookings: [] } })

    render(<MyBookingsPage />)

    await waitFor(() => {
      expect(screen.getByText(/no bookings yet/i)).toBeInTheDocument()
    })
  })

  it('renders error alert when loading bookings fails and retries on Refresh', async () => {
    const user = userEvent.setup()
    vi.mocked(apiClient.get)
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValueOnce({ data: { bookings: [buildBooking()] } })

    render(<MyBookingsPage />)

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/unable to load bookings/i)
    })

    await user.click(screen.getByRole('button', { name: /refresh/i }))
    await waitFor(() => {
      expect(screen.getByText('React Summit India')).toBeInTheDocument()
    })
  })

  it('cancels an eligible confirmed booking and updates status to cancelled', async () => {
    const user = userEvent.setup()
    const eligible = buildBooking({ id: 'bk-eligible', status: 'confirmed' })
    const alreadyCancelled = buildBooking({ id: 'bk-cancelled', status: 'cancelled' })
    const startedEventBooking = buildBooking({
      id: 'bk-started',
      status: 'confirmed',
      event: {
        id: 'evt-old',
        eventCode: 'OLD-1',
        name: 'Started Concert',
        venue: 'Delhi',
        category: 'Music',
        dateTime: '2020-01-01T10:00:00.000Z',
        endsAt: '2099-01-01T12:00:00.000Z',
        ticketPrice: 10000,
      },
    })

    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: { bookings: [eligible, alreadyCancelled, startedEventBooking] },
    })
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      data: { booking: { ...eligible, status: 'cancelled' } },
    })

    render(<MyBookingsPage />)

    await waitFor(() => {
      expect(screen.getByText('Started Concert')).toBeInTheDocument()
    })

    const cancelButtons = screen.getAllByRole('button', { name: /cancel booking/i })
    expect(cancelButtons).toHaveLength(1)

    await user.click(cancelButtons[0]!)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /confirm cancel/i }))

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument()
    })
    expect(screen.getByText(/booking cancelled and seats restored/i)).toBeInTheDocument()
    expect(apiClient.post).toHaveBeenCalledWith('/bookings/bk-eligible/cancel')
  })

  it('shows API error alert when cancelling a booking fails with 409', async () => {
    const user = userEvent.setup()
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: { bookings: [buildBooking()] },
    })
    const conflictError = new AxiosError('Conflict', 'ERR_BAD_REQUEST', undefined, undefined, {
      data: { error: 'Cannot cancel after event start' },
      status: 409,
      statusText: 'Conflict',
      headers: {},
      config: { headers: new AxiosHeaders() },
    })
    vi.mocked(apiClient.post).mockRejectedValueOnce(conflictError)

    render(<MyBookingsPage />)

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /cancel booking/i })).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /cancel booking/i }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /confirm cancel/i }))

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Cannot cancel after event start')
    })

    await user.click(screen.getByRole('button', { name: /dismiss error/i }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('closes cancel confirmation modal on Keep Booking without cancelling', async () => {
    const user = userEvent.setup()
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: { bookings: [buildBooking()] },
    })

    render(<MyBookingsPage />)

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /cancel booking/i })).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /cancel booking/i }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /keep booking/i }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(apiClient.post).not.toHaveBeenCalled()
  })
})
