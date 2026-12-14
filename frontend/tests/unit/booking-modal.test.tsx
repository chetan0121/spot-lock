import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError, AxiosHeaders } from 'axios'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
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
    dateTime: '2099-12-20T12:30:00.000Z',
    endsAt: '2099-12-20T15:30:00.000Z',
    ticketPrice: 50000,
    totalSeats: 100,
    availableSeats: 42,
    ...overrides,
  }
}

function renderEventsWithRouter() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<EventsPage />} />
        <Route path="/bookings" element={<div>My Bookings Destination</div>} />
      </Routes>
    </MemoryRouter>
  )
}

describe('Ticket booking flow', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('clamps out-of-focus quantity, supports +/- stepper, and opens Booking Confirmed popup', async () => {
    const user = userEvent.setup()
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: { events: [buildEvent()] } })
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      data: {
        booking: {
          id: 'bk-1',
          userId: 'u1',
          eventId: 'evt-1',
          tickets: 2,
          totalPrice: 100000,
          status: 'confirmed',
          createdAt: '2026-12-13T15:00:00.000Z',
        },
      },
    })

    renderEventsWithRouter()

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /book tickets/i })).toBeEnabled()
    })

    await user.click(screen.getByRole('button', { name: /book tickets/i }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    const quantityInput = screen.getByLabelText(/ticket quantity/i)

    // Out-of-focus clamp: negative -> 0
    await user.clear(quantityInput)
    await user.type(quantityInput, '-5')
    fireEvent.blur(quantityInput)
    expect(quantityInput).toHaveValue(0)

    // Out-of-focus clamp: > availableSeats -> availableSeats (42)
    await user.clear(quantityInput)
    await user.type(quantityInput, '100')
    fireEvent.blur(quantityInput)
    expect(quantityInput).toHaveValue(42)

    // Stepper - and +
    await user.clear(quantityInput)
    await user.type(quantityInput, '1')
    await user.click(screen.getByRole('button', { name: /increase quantity/i }))
    expect(quantityInput).toHaveValue(2)
    expect(screen.getByText(/₹1,000.00/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /decrease quantity/i }))
    expect(quantityInput).toHaveValue(1)
    await user.click(screen.getByRole('button', { name: /increase quantity/i }))
    expect(quantityInput).toHaveValue(2)

    await user.click(screen.getByRole('button', { name: /confirm booking/i }))

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /booking confirmed/i })).toBeInTheDocument()
    })
    expect(apiClient.post).toHaveBeenCalledWith('/events/evt-1/book', { tickets: 2 })
    expect(screen.getByText(/40 \/ 100 seats/i)).toBeInTheDocument()

    expect(screen.getByRole('button', { name: /^close$/i })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /view my bookings/i }))
    expect(screen.getByText('My Bookings Destination')).toBeInTheDocument()
  })

  it('closes Booking Confirmed popup when clicking Close', async () => {
    const user = userEvent.setup()
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: { events: [buildEvent()] } })
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      data: {
        booking: {
          id: 'bk-1',
          userId: 'u1',
          eventId: 'evt-1',
          tickets: 1,
          totalPrice: 50000,
          status: 'confirmed',
          createdAt: '2026-12-13T15:00:00.000Z',
        },
      },
    })

    renderEventsWithRouter()

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /book tickets/i })).toBeEnabled()
    })

    await user.click(screen.getByRole('button', { name: /book tickets/i }))
    await user.click(screen.getByRole('button', { name: /confirm booking/i }))

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /booking confirmed/i })).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /^close$/i }))
    expect(
      screen.queryByRole('heading', { name: /booking confirmed/i })
    ).not.toBeInTheDocument()
  })

  it('shows API conflict error when booking fails with 409', async () => {
    const user = userEvent.setup()
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: { events: [buildEvent()] } })
    const conflictError = new AxiosError('Conflict', 'ERR_BAD_REQUEST', undefined, undefined, {
      data: { error: 'Insufficient seats available' },
      status: 409,
      statusText: 'Conflict',
      headers: {},
      config: { headers: new AxiosHeaders() },
    })
    vi.mocked(apiClient.post).mockRejectedValueOnce(conflictError)

    renderEventsWithRouter()

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /book tickets/i })).toBeEnabled()
    })

    await user.click(screen.getByRole('button', { name: /book tickets/i }))
    await user.click(screen.getByRole('button', { name: /confirm booking/i }))

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Insufficient seats available')
    })

    await user.click(screen.getByRole('button', { name: /dismiss error/i }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('rejects zero/invalid ticket quantity and closes modal on Cancel', async () => {
    const user = userEvent.setup()
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: { events: [buildEvent()] } })

    renderEventsWithRouter()

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /book tickets/i })).toBeEnabled()
    })

    await user.click(screen.getByRole('button', { name: /book tickets/i }))
    const quantityInput = screen.getByLabelText(/ticket quantity/i)

    await user.clear(quantityInput)
    await user.type(quantityInput, '0')
    await user.click(screen.getByRole('button', { name: /confirm booking/i }))

    expect(screen.getByRole('alert')).toHaveTextContent(/whole number of at least 1/i)
    expect(apiClient.post).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: /cancel/i }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('allows booking more than 200 tickets when total price is within 2,000,000,000 paise', async () => {
    const user = userEvent.setup()
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: {
        events: [buildEvent({ availableSeats: 500, totalSeats: 500, ticketPrice: 1000 })],
      },
    })
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      data: {
        booking: {
          id: 'bk-250',
          userId: 'user-1',
          eventId: 'evt-1',
          tickets: 250,
          totalPrice: 250000,
          status: 'confirmed',
          createdAt: '2026-12-13T10:00:00.000Z',
        },
      },
    })

    renderEventsWithRouter()

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /book tickets/i })).toBeEnabled()
    })

    await user.click(screen.getByRole('button', { name: /book tickets/i }))
    const quantityInput = screen.getByLabelText(/ticket quantity/i)

    await user.clear(quantityInput)
    await user.type(quantityInput, '250')
    await user.click(screen.getByRole('button', { name: /confirm booking/i }))

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith('/events/evt-1/book', { tickets: 250 })
    })
  })

  it('rejects booking when total price exceeds 2,000,000,000 paise', async () => {
    const user = userEvent.setup()
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: {
        events: [buildEvent({ availableSeats: 500, totalSeats: 500, ticketPrice: 10_000_000 })],
      },
    })

    renderEventsWithRouter()

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /book tickets/i })).toBeEnabled()
    })

    await user.click(screen.getByRole('button', { name: /book tickets/i }))
    const quantityInput = screen.getByLabelText(/ticket quantity/i)

    await user.clear(quantityInput)
    await user.type(quantityInput, '201')
    await user.click(screen.getByRole('button', { name: /confirm booking/i }))

    expect(screen.getByRole('alert')).toHaveTextContent(/cannot exceed ₹2,00,00,000/i)
    expect(apiClient.post).not.toHaveBeenCalled()
  })

  it('closes BookingModal on Escape key when not submitting', async () => {
    const user = userEvent.setup()
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: { events: [buildEvent()] },
    })

    renderEventsWithRouter()

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /book tickets/i })).toBeEnabled()
    })

    const bookBtn = screen.getByRole('button', { name: /book tickets/i })
    await user.click(bookBtn)
    const dialog = screen.getByRole('dialog')
    expect(dialog).toBeInTheDocument()
    expect(dialog.contains(document.activeElement)).toBe(true)

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(bookBtn).toHaveFocus()
  })

  it('displays Free instead of ₹0.00 for free events in BookingModal and confirmation', async () => {
    const user = userEvent.setup()
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: { events: [buildEvent({ availableSeats: 12, ticketPrice: 0 })] },
    })
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      data: {
        booking: {
          id: 'bk-free',
          userId: 'user-1',
          eventId: 'evt-1',
          tickets: 1,
          totalPrice: 0,
          status: 'confirmed',
          createdAt: '2026-12-13T15:00:00.000Z',
        },
      },
    })

    renderEventsWithRouter()

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /book tickets/i })).toBeEnabled()
    })

    await user.click(screen.getByRole('button', { name: /book tickets/i }))
    expect(screen.getByText(/12 seats available · free/i)).toBeInTheDocument()
    expect(screen.queryByText(/₹0\.00/)).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /confirm booking/i }))
    await waitFor(() => {
      expect(screen.getByText(/booking confirmed/i)).toBeInTheDocument()
    })
    expect(within(screen.getByRole('dialog')).getByText('Free')).toBeInTheDocument()
    expect(screen.queryByText(/₹0\.00/)).not.toBeInTheDocument()
  })
})
