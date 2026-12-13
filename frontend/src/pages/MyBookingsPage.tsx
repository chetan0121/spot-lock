import { useEffect, useState } from 'react'
import { bookingsApi } from '../api/bookings.ts'
import { getApiErrorMessage } from '../api/client.ts'
import type { BookingItem } from '../types/index.ts'
import { formatIstDateTime, formatPaiseToInr } from '../utils/format.ts'

export function MyBookingsPage() {
  const [bookings, setBookings] = useState<BookingItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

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

      {!isLoading && !error && bookings.length > 0 && (
        <div className="space-y-4">
          {bookings.map(booking => (
            <article
              key={booking.id}
              className="flex flex-col justify-between gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center"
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
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
