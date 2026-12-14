import { useState, type FormEvent } from 'react'
import { bookingsApi } from '../api/bookings.ts'
import { getApiErrorMessage } from '../api/client.ts'
import { ErrorAlert } from './ErrorAlert.tsx'
import { MAX_BOOKING_TOTAL_PAISE, type BookingItem, type EventItem } from '../types/index.ts'
import { formatPaiseToInr } from '../utils/format.ts'
import { useModalDismiss } from '../utils/useModalDismiss.ts'

export interface BookingModalProps {
  event: EventItem
  onClose: () => void
  onBooked: (booking: BookingItem) => void
}

function clampQuantity(raw: string, maxSeats: number): number {
  const parsed = Number(raw)
  if (raw.trim() === '' || Number.isNaN(parsed)) {
    return 0
  }
  return Math.max(0, Math.min(maxSeats, Math.trunc(parsed)))
}

export function BookingModal({ event, onClose, onBooked }: BookingModalProps) {
  const [ticketsInput, setTicketsInput] = useState('1')
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const handleBackdropClick = useModalDismiss(onClose, isSubmitting)

  const parsedTickets = Number(ticketsInput)
  const isValidInteger =
    ticketsInput.trim() !== '' && Number.isInteger(parsedTickets) && parsedTickets >= 1
  const previewTotal = isValidInteger ? parsedTickets * event.ticketPrice : 0
  const numericCurrent = clampQuantity(ticketsInput, event.availableSeats)

  function handleBlur() {
    setTicketsInput(String(clampQuantity(ticketsInput, event.availableSeats)))
  }

  function handleStep(delta: number) {
    setError(null)
    const next = Math.max(0, Math.min(event.availableSeats, numericCurrent + delta))
    setTicketsInput(String(next))
  }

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

    if (parsedTickets * event.ticketPrice > MAX_BOOKING_TOTAL_PAISE) {
      setError('Booking total cannot exceed ₹2,00,00,000.00')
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
    <div
      onClick={handleBackdropClick}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-modal-title"
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              {event.eventCode} · {event.category}
            </p>
            <h3 id="booking-modal-title" className="mt-1 text-lg font-semibold text-slate-900">
              Book {event.name}
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              {event.availableSeats} seats available ·{' '}
              {event.ticketPrice === 0 ? 'Free' : `${formatPaiseToInr(event.ticketPrice)} each`}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <svg
              aria-hidden="true"
              className="h-5 w-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {error && (
          <div className="mt-4">
            <ErrorAlert message={error} onDismiss={() => setError(null)} />
          </div>
        )}

        <form noValidate onSubmit={e => void handleSubmit(e)} className="mt-5 space-y-5">
          <div>
            <label
              htmlFor="booking-tickets"
              className="block text-sm font-medium text-slate-700"
            >
              Ticket Quantity
            </label>
            <div className="mt-2 inline-flex w-full items-center rounded-xl border border-slate-300 bg-slate-50 p-1">
              <button
                type="button"
                aria-label="Decrease quantity"
                disabled={numericCurrent <= 0 || isSubmitting}
                onClick={() => handleStep(-1)}
                className="flex h-9 w-10 cursor-pointer items-center justify-center rounded-lg bg-white text-lg font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
              >
                −
              </button>
              <input
                id="booking-tickets"
                type="number"
                min="0"
                max={event.availableSeats}
                step="1"
                value={ticketsInput}
                onChange={e => setTicketsInput(e.target.value)}
                onBlur={handleBlur}
                className="w-full [appearance:textfield] bg-transparent text-center text-base font-semibold text-slate-900 tabular-nums focus:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
              />
              <button
                type="button"
                aria-label="Increase quantity"
                disabled={numericCurrent >= event.availableSeats || isSubmitting}
                onClick={() => handleStep(1)}
                className="flex h-9 w-10 cursor-pointer items-center justify-center rounded-lg bg-white text-lg font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
              >
                +
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3">
            <span className="text-sm font-medium text-slate-600">Total Amount</span>
            <span className="text-base font-bold text-slate-900 tabular-nums">
              {event.ticketPrice === 0 ? (
                <span className="text-emerald-700">Free</span>
              ) : (
                formatPaiseToInr(previewTotal)
              )}
            </span>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="cursor-pointer rounded-lg bg-slate-900 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting ? 'Booking...' : 'Confirm Booking'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
