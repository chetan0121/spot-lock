import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError, AxiosHeaders } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from '../../src/api/client.ts'
import { AdminPage } from '../../src/pages/AdminPage.tsx'
import type { EventItem } from '../../src/types/index.ts'

vi.mock('../../src/api/client.ts', async importOriginal => {
  const actual = await importOriginal<typeof import('../../src/api/client.ts')>()
  return {
    ...actual,
    apiClient: {
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
      delete: vi.fn(),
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
    dateTime: '2099-12-20T12:30:00.000Z',
    endsAt: '2099-12-20T15:30:00.000Z',
    ticketPrice: 50000,
    totalSeats: 100,
    availableSeats: 42,
    ...overrides,
  }
}

describe('AdminPage event management', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('validates end time and creates a new event via POST /api/events', async () => {
    const user = userEvent.setup()
    const created = buildEvent({ id: 'evt-2', eventCode: 'MUSIC-1', name: 'Indie Fest' })
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: { events: [] } })
    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: { event: created } })

    render(<AdminPage />)

    await waitFor(() => {
      expect(screen.getByLabelText(/event code/i)).toBeInTheDocument()
    })

    await user.type(screen.getByLabelText(/event code/i), 'MUSIC-1')
    await user.type(screen.getByLabelText(/event name/i), 'Indie Fest')
    await user.type(screen.getByLabelText(/venue/i), 'Mumbai Arena')
    await user.selectOptions(screen.getByLabelText(/category/i), 'Music')
    await user.type(screen.getByLabelText(/start time/i), '2099-12-20T18:00')
    await user.type(screen.getByLabelText(/end time/i), '2099-12-20T17:00')
    await user.type(screen.getByLabelText(/price \(inr\)/i), '500')
    await user.type(screen.getByLabelText(/total seats/i), '100')

    await user.click(screen.getByRole('button', { name: /create event/i }))
    expect(screen.getByRole('alert')).toHaveTextContent(/end time must be after start time/i)
    expect(apiClient.post).not.toHaveBeenCalled()

    await user.clear(screen.getByLabelText(/end time/i))
    await user.type(screen.getByLabelText(/end time/i), '2099-12-20T21:00')
    await user.click(screen.getByRole('button', { name: /create event/i }))

    await waitFor(() => {
      expect(screen.getByText('Indie Fest')).toBeInTheDocument()
    })
    expect(apiClient.post).toHaveBeenCalledWith('/events', {
      eventCode: 'MUSIC-1',
      name: 'Indie Fest',
      venue: 'Mumbai Arena',
      category: 'Music',
      dateTime: '2099-12-20T18:00:00+05:30',
      endsAt: '2099-12-20T21:00:00+05:30',
      ticketPrice: 50000,
      totalSeats: 100,
    })
  })

  it('edits an event via PUT /api/events/:id without sending seat fields', async () => {
    const user = userEvent.setup()
    const existing = buildEvent()
    const updated = buildEvent({ name: 'React Summit Updated' })
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: { events: [existing] } })
    vi.mocked(apiClient.put).mockResolvedValueOnce({ data: { event: updated } })

    render(<AdminPage />)

    await waitFor(() => {
      expect(screen.getByText('React Summit India')).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /edit/i }))
    const nameInput = screen.getByLabelText(/event name/i)
    await user.clear(nameInput)
    await user.type(nameInput, 'React Summit Updated')
    await user.click(screen.getByRole('button', { name: /save changes/i }))

    await waitFor(() => {
      expect(screen.getByText('React Summit Updated')).toBeInTheDocument()
    })

    const putCall = vi.mocked(apiClient.put).mock.calls[0]
    expect(putCall?.[0]).toBe('/events/evt-1')
    expect(putCall?.[1]).not.toHaveProperty('totalSeats')
    expect(putCall?.[1]).not.toHaveProperty('availableSeats')
  })

  it('deletes an event and displays 409 conflict errors', async () => {
    const user = userEvent.setup()
    const event = buildEvent()
    const conflictError = new AxiosError('Conflict', 'ERR_BAD_REQUEST', undefined, undefined, {
      data: { error: 'Cannot delete an event with existing bookings' },
      status: 409,
      statusText: 'Conflict',
      headers: {},
      config: { headers: new AxiosHeaders() },
    })

    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: { events: [event] } })
    vi.mocked(apiClient.delete)
      .mockRejectedValueOnce(conflictError)
      .mockResolvedValueOnce({ data: { message: 'Event deleted' } })

    render(<AdminPage />)

    await waitFor(() => {
      expect(screen.getByText('React Summit India')).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /delete/i }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(apiClient.delete).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: /confirm delete/i }))
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Cannot delete an event with existing bookings'
      )
    })

    await user.click(screen.getByRole('button', { name: /dismiss error/i }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /confirm delete/i }))
    await waitFor(() => {
      expect(screen.queryByText('React Summit India')).not.toBeInTheDocument()
    })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(apiClient.delete).toHaveBeenCalledWith('/events/evt-1')
  })

  it('validates and adds seats via Add Seats stepper popup and POST /api/events/:id/add-seats', async () => {
    const user = userEvent.setup()
    const existing = buildEvent()
    const updated = buildEvent({ totalSeats: 125, availableSeats: 67 })

    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: { events: [existing] } })
    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: { event: updated } })

    render(<AdminPage />)

    await waitFor(() => {
      expect(screen.getByText(/42 \/ 100 seats left/i)).toBeInTheDocument()
    })
    expect(screen.getByText(/20 Dec 2099, 6:00 pm – 20 Dec 2099, 9:00 pm/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /add seats/i }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    const addSeatsInput = screen.getByLabelText(/seats to add/i)
    await user.clear(addSeatsInput)
    await user.type(addSeatsInput, '0')
    await user.click(screen.getByRole('button', { name: /confirm add seats/i }))
    expect(screen.getByRole('alert')).toHaveTextContent(/at least 1/i)
    expect(apiClient.post).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: /increase seats/i }))
    expect(addSeatsInput).toHaveValue(1)
    await user.click(screen.getByRole('button', { name: /increase seats/i }))
    expect(addSeatsInput).toHaveValue(2)
    await user.click(screen.getByRole('button', { name: /decrease seats/i }))
    expect(addSeatsInput).toHaveValue(1)

    await user.click(screen.getByRole('button', { name: /cancel/i }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /add seats/i }))
    const reopenedInput = screen.getByLabelText(/seats to add/i)
    await user.clear(reopenedInput)
    await user.type(reopenedInput, '99999999')
    await user.tab()
    expect(reopenedInput).toHaveValue(9999900)

    await user.clear(reopenedInput)
    await user.type(reopenedInput, '25')
    await user.click(screen.getByRole('button', { name: /confirm add seats/i }))

    await waitFor(() => {
      expect(screen.getByText(/67 \/ 125 seats left/i)).toBeInTheDocument()
    })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(apiClient.post).toHaveBeenCalledWith('/events/evt-1/add-seats', { seats: 25 })
  })

  it('rejects past start time, price above 100000 INR, and totalSeats above 10000000', async () => {
    const user = userEvent.setup()
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: { events: [] } })

    render(<AdminPage />)

    await user.type(screen.getByLabelText(/event code/i), 'EVT-LIMIT')
    await user.type(screen.getByLabelText(/^event name$/i), 'Limit Event')
    await user.type(screen.getByLabelText(/venue/i), 'Hall A')
    await user.selectOptions(screen.getByLabelText(/category/i), 'Concert')
    await user.type(screen.getByLabelText(/start time/i), '2020-01-01T10:00')
    await user.type(screen.getByLabelText(/end time/i), '2030-01-01T12:00')
    await user.type(screen.getByLabelText(/price \(inr\)/i), '500')
    await user.type(screen.getByLabelText(/total seats/i), '100')

    await user.click(screen.getByRole('button', { name: /create event/i }))
    expect(screen.getByRole('alert')).toHaveTextContent(/start time must be in the future/i)
    expect(apiClient.post).not.toHaveBeenCalled()

    await user.clear(screen.getByLabelText(/start time/i))
    await user.type(screen.getByLabelText(/start time/i), '2030-01-01T10:00')
    await user.clear(screen.getByLabelText(/price \(inr\)/i))
    await user.type(screen.getByLabelText(/price \(inr\)/i), '100001')

    await user.click(screen.getByRole('button', { name: /create event/i }))
    expect(screen.getByRole('alert')).toHaveTextContent(/cannot exceed ₹1,00,000/i)
    expect(apiClient.post).not.toHaveBeenCalled()

    await user.clear(screen.getByLabelText(/price \(inr\)/i))
    await user.type(screen.getByLabelText(/price \(inr\)/i), '500')
    await user.clear(screen.getByLabelText(/total seats/i))
    await user.type(screen.getByLabelText(/total seats/i), '10000001')

    await user.click(screen.getByRole('button', { name: /create event/i }))
    expect(screen.getByRole('alert')).toHaveTextContent(/total seats cannot exceed 10,000,000/i)
    expect(apiClient.post).not.toHaveBeenCalled()
  })

  it('preserves form inputs when creating an event fails with an API error', async () => {
    const user = userEvent.setup()
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: { events: [] } })
    const conflictError = new AxiosError('Conflict', 'ERR_BAD_REQUEST', undefined, undefined, {
      data: { error: 'An event with this code already exists' },
      status: 409,
      statusText: 'Conflict',
      headers: {},
      config: { headers: new AxiosHeaders() },
    })
    vi.mocked(apiClient.post).mockRejectedValueOnce(conflictError)

    render(<AdminPage />)

    await user.type(screen.getByLabelText(/event code/i), 'DUP-1')
    await user.type(screen.getByLabelText(/event name/i), 'Duplicate Event')
    await user.type(screen.getByLabelText(/venue/i), 'Hall A')
    await user.selectOptions(screen.getByLabelText(/category/i), 'Concert')
    await user.type(screen.getByLabelText(/start time/i), '2030-01-01T10:00')
    await user.type(screen.getByLabelText(/end time/i), '2030-01-01T12:00')
    await user.type(screen.getByLabelText(/price \(inr\)/i), '500')
    await user.type(screen.getByLabelText(/total seats/i), '100')

    await user.click(screen.getByRole('button', { name: /create event/i }))

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'An event with this code already exists'
      )
    })
    expect(screen.getByLabelText(/event code/i)).toHaveValue('DUP-1')
    expect(screen.getByLabelText(/event name/i)).toHaveValue('Duplicate Event')
  })

  it('resets all events after confirmation via POST /api/admin/events/reset', async () => {
    const user = userEvent.setup()
    const existing = buildEvent({ id: 'evt-1', name: 'Old Event' })
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: { events: [existing] } })
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      data: { deletedBookings: 1, deletedEvents: 1 },
    })

    render(<AdminPage />)

    await waitFor(() => {
      expect(screen.getByText('Old Event')).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /^reset events$/i }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /confirm reset/i }))

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith('/admin/events/reset')
    })
    await waitFor(() => {
      expect(screen.queryByText('Old Event')).not.toBeInTheDocument()
    })
  })

  it('resets and seeds demo events via POST /api/admin/events/reset then /demo', async () => {
    const user = userEvent.setup()
    const demoEvent = buildEvent({ id: 'demo-1', name: 'Midnight Sufi & Indie Live' })
    vi.mocked(apiClient.get)
      .mockResolvedValueOnce({ data: { events: [] } })
      .mockResolvedValueOnce({ data: { events: [demoEvent] } })
    vi.mocked(apiClient.post)
      .mockResolvedValueOnce({ data: { deletedBookings: 0, deletedEvents: 0 } })
      .mockResolvedValueOnce({ data: { createdEvents: 10 } })

    render(<AdminPage />)

    await waitFor(() => {
      expect(screen.getByText(/no events created yet/i)).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /reset & add demo events/i }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /confirm/i }))

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenNthCalledWith(1, '/admin/events/reset')
      expect(apiClient.post).toHaveBeenNthCalledWith(2, '/admin/events/demo')
    })
    await waitFor(() => {
      expect(screen.getByText('Midnight Sufi & Indie Live')).toBeInTheDocument()
    })
  })

  it('clears stale events when reset succeeds but demo seed fails, and supports Refresh on load error', async () => {
    const user = userEvent.setup()
    const existing = buildEvent({ id: 'evt-old', name: 'Old Event' })
    vi.mocked(apiClient.get)
      .mockRejectedValueOnce(new Error('Load failed'))
      .mockResolvedValueOnce({ data: { events: [existing] } })
    vi.mocked(apiClient.post)
      .mockResolvedValueOnce({ data: { deletedBookings: 0, deletedEvents: 1 } })
      .mockRejectedValueOnce(new Error('Seed failed'))

    render(<AdminPage />)

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/unable to load events/i)
    })

    await user.click(screen.getByRole('button', { name: /refresh/i }))
    await waitFor(() => {
      expect(screen.getByText('Old Event')).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /reset & add demo events/i }))
    await user.click(screen.getByRole('button', { name: /confirm/i }))

    await waitFor(() => {
      expect(screen.queryByText('Old Event')).not.toBeInTheDocument()
      expect(screen.getByRole('alert')).toHaveTextContent(
        /unable to reset and seed demo events/i
      )
    })
  })

  it('rejects INR prices with more than 2 decimal places in AdminEventForm', async () => {
    const user = userEvent.setup()
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: { events: [] } })

    render(<AdminPage />)

    await waitFor(() => {
      expect(screen.getByLabelText(/event code/i)).toBeInTheDocument()
    })

    await user.type(screen.getByLabelText(/event code/i), 'DEC-1')
    await user.type(screen.getByLabelText(/event name/i), 'Decimal Test')
    await user.type(screen.getByLabelText(/venue/i), 'Hall A')
    await user.selectOptions(screen.getByLabelText(/category/i), 'Concert')
    await user.type(screen.getByLabelText(/start time/i), '2099-01-01T10:00')
    await user.type(screen.getByLabelText(/end time/i), '2099-01-01T12:00')
    await user.type(screen.getByLabelText(/price \(inr\)/i), '10.129')
    await user.type(screen.getByLabelText(/total seats/i), '10')
    await user.click(screen.getByRole('button', { name: /create event/i }))

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/at most 2 decimal places/i)
    })
    expect(apiClient.post).not.toHaveBeenCalled()
  })

  it('disables AddSeatsModal stepper and close buttons while submitting', async () => {
    const user = userEvent.setup()
    const event = buildEvent({ id: 'evt-seats', totalSeats: 50, availableSeats: 10 })
    let resolveAddSeats!: (value: { data: { event: EventItem } }) => void
    const addSeatsPromise = new Promise<{ data: { event: EventItem } }>(resolve => {
      resolveAddSeats = resolve
    })

    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: { events: [event] } })
    vi.mocked(apiClient.post).mockReturnValueOnce(addSeatsPromise as never)

    render(<AdminPage />)

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /add seats/i })).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /add seats/i }))
    await user.click(screen.getByRole('button', { name: /confirm add seats/i }))

    expect(screen.getByRole('button', { name: /decrease seats/i })).toBeDisabled()
    expect(screen.getByRole('button', { name: /increase seats/i })).toBeDisabled()
    expect(screen.getByRole('button', { name: /close modal/i })).toBeDisabled()

    resolveAddSeats({ data: { event: { ...event, totalSeats: 51, availableSeats: 11 } } })
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
  })

  it('closes Reset modal on Cancel and shows error alert when reset fails', async () => {
    const user = userEvent.setup()
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: { events: [] } })
    vi.mocked(apiClient.post).mockRejectedValueOnce(new Error('Reset failed'))

    render(<AdminPage />)

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /^reset events$/i })).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /^reset events$/i }))
    await user.click(screen.getByRole('button', { name: /cancel/i }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^reset events$/i }))
    await user.click(screen.getByRole('button', { name: /confirm reset/i }))

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Unable to reset events')
    })

    await user.click(screen.getByRole('button', { name: /dismiss error/i }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('toggles Create Event form visibility and shows success banner on reset', async () => {
    const user = userEvent.setup()
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: { events: [] } })
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      data: { deletedBookings: 0, deletedEvents: 2 },
    })

    render(<AdminPage />)

    await waitFor(() => {
      expect(screen.getByLabelText(/event code/i)).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /hide form/i }))
    expect(screen.queryByLabelText(/event code/i)).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /new event/i }))
    expect(screen.getByLabelText(/event code/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^reset events$/i }))
    await user.click(screen.getByRole('button', { name: /confirm reset/i }))

    await waitFor(() => {
      expect(screen.getByText(/all events and bookings have been reset/i)).toBeInTheDocument()
    })
  })
})
