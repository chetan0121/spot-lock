import { useState, type FormEvent } from 'react'
import { bookingsApi } from '../api/bookings.ts'
import { getApiErrorMessage } from '../api/client.ts'
import type { BookingItem, EventItem } from '../types/index.ts'
import { formatPaiseToInr } from '../utils/format.ts'

export interface BookingModalProps {
  event: EventItem
  onClose: () => void
  onBooked: (booking: BookingItem) => void
}

export function BookingModal({ event, onClose, onBooked }: BookingModalProps) {
  const [ticketsInput, setTicketsInput] = useState('1')
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const parsedTickets = Number(ticketsInput)
  const isValidInteger = Number.isInteger(parsedTickets) && parsedTickets >= 1
  const previewTotal = isValidInteger ? parsedTickets * event.ticketPrice : 0

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)

    if (!isValidInteger) {
      setError('Ticket quantity must be a whole number of at least 1')
      return
    }

    if (parsedTickets > event.availableSeats) {
      setError(`Cannot exceed available seats (${event.availableSeats})`)
      return
    }

    setIsSubmitting(true)
    try {
      const booking = await bookingsApi.bookEvent(event.id, parsedTickets)
      onBooked(booking)
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to complete booking'))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-modal-title"
        className="w-full max-w-md rounded-lg bg-white p-6 shadow-lg"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 id="booking-modal-title" className="text-lg font-semibold text-slate-900">
              Book {event.name}
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              {event.availableSeats} seats available · {formatPaiseToInr(event.ticketPrice)}{' '}
              each
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md px-2 py-1 text-sm text-slate-500 hover:bg-slate-100"
          >
            Close
          </button>
        </div>

        {error && (
          <p role="alert" className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}

        <form noValidate onSubmit={e => void handleSubmit(e)} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="booking-tickets"
              className="block text-sm font-medium text-slate-700"
            >
              Ticket Quantity
            </label>
            <input
              id="booking-tickets"
              type="number"
              min="1"
              step="1"
              value={ticketsInput}
              onChange={e => setTicketsInput(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <p className="text-sm font-medium text-slate-900">
            Total: <span>{formatPaiseToInr(previewTotal)}</span>
          </p>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {isSubmitting ? 'Booking...' : 'Confirm Booking'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
