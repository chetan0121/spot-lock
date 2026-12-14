import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { EventCard } from '../../src/components/EventCard.tsx'
import type { EventItem } from '../../src/types/index.ts'

function buildEvent(overrides: Partial<EventItem> = {}): EventItem {
  return {
    id: 'evt-1',
    eventCode: 'TECH-101',
    name: 'React Summit India',
    venue: 'Bengaluru Hall',
    category: 'Tech',
    dateTime: '2099-12-20T12:30:00.000Z',
    endsAt: '2099-12-20T15:30:00.000Z',
    ticketPrice: 49900,
    totalSeats: 100,
    availableSeats: 42,
    ...overrides,
  }
}

describe('EventCard booking eligibility', () => {
  it('enables Book Tickets only for Available events and shows clear disabled labels for Full, Started, and Ended', () => {
    const onBookClick = vi.fn()

    const { rerender } = render(<EventCard event={buildEvent()} onBookClick={onBookClick} />)
    expect(screen.getByRole('button', { name: /book tickets/i })).toBeEnabled()

    rerender(<EventCard event={buildEvent({ availableSeats: 0 })} onBookClick={onBookClick} />)
    expect(screen.getByRole('button', { name: /sold out/i })).toBeDisabled()

    rerender(
      <EventCard
        event={buildEvent({
          dateTime: '2020-01-01T10:00:00.000Z',
          endsAt: '2099-12-20T15:30:00.000Z',
        })}
        onBookClick={onBookClick}
      />
    )
    expect(screen.getByRole('button', { name: /event started/i })).toBeDisabled()

    rerender(
      <EventCard
        event={buildEvent({
          dateTime: '2020-01-01T10:00:00.000Z',
          endsAt: '2020-01-01T12:00:00.000Z',
          ticketPrice: 0,
        })}
        onBookClick={onBookClick}
      />
    )
    expect(screen.getByRole('button', { name: /event ended/i })).toBeDisabled()
    expect(screen.getByText('Free')).toBeInTheDocument()
  })
})
