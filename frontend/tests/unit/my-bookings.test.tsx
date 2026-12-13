import { render, screen, waitFor } from '@testing-library/react'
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

  it('renders error alert when loading bookings fails', async () => {
    vi.mocked(apiClient.get).mockRejectedValueOnce(new Error('Network error'))

    render(<MyBookingsPage />)

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/unable to load bookings/i)
    })
  })
})
