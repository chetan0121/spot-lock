import { useEffect, useState } from 'react'
import { bookingsApi } from '../api/bookings.ts'
import { getApiErrorMessage } from '../api/client.ts'
import type { BookingItem } from '../types/index.ts'
import { formatIstDateTime, formatPaiseToInr } from '../utils/format.ts'

function isCancellationEligible(booking: BookingItem, now: Date = new Date()): boolean {
  if (booking.status !== 'confirmed' || !booking.event) {
    return false
  }
  return new Date(booking.event.dateTime) > now
}

export function MyBookingsPage() {
  const [bookings, setBookings] = useState<BookingItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [cancellingId, setCancellingId] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    bookingsApi
      .listMine()
      .then(data => {
        if (!cancelled) {
          setBookings(data)
        }
      })
      .catch(err => {
        if (!cancelled) {
          setError(getApiErrorMessage(err, 'Unable to load bookings'))
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [])

  async function handleCancel(bookingId: string) {
    setError(null)
    setCancellingId(bookingId)
    try {
      const updated = await bookingsApi.cancelBooking(bookingId)
      setBookings(prev =>
        prev.map(item => (item.id === bookingId ? { ...item, status: updated.status } : item))
      )
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to cancel booking'))
    } finally {
      setCancellingId(null)
    }
  }

  return (
    <section className="space-y-6">
      <h2 className="text-xl font-semibold text-slate-900">My Bookings</h2>

      {isLoading && <p className="text-sm text-slate-600">Loading bookings...</p>}

      {error && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      {!isLoading && !error && bookings.length === 0 && (
        <p className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
          No bookings yet.
        </p>
      )}

      {!isLoading && bookings.length > 0 && (
        <div className="space-y-4">
          {bookings.map(booking => (
            <article
              key={booking.id}
              className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition-shadow hover:shadow-md sm:flex-row sm:items-center"
            >
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-semibold text-slate-900">
                    {booking.event?.name ?? 'Event'}
                  </h3>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                      booking.status === 'confirmed'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-slate-200 bg-slate-100 text-slate-600'
                    }`}
                  >
                    {booking.status}
                  </span>
                </div>

                {booking.event && (
                  <p className="mt-1 text-sm text-slate-600">
                    {booking.event.eventCode} · {booking.event.venue} ·{' '}
                    {formatIstDateTime(booking.event.dateTime)}
                  </p>
                )}

                <p className="mt-2 text-sm font-medium text-slate-800">
                  {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'} ·{' '}
                  {formatPaiseToInr(booking.totalPrice)}
                </p>
              </div>

              {isCancellationEligible(booking) && (
                <button
                  type="button"
                  disabled={cancellingId === booking.id}
                  onClick={() => void handleCancel(booking.id)}
                  className="cursor-pointer rounded-md border border-red-300 px-3 py-1.5 text-sm font-medium text-red-700 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {cancellingId === booking.id ? 'Cancelling...' : 'Cancel Booking'}
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
