import { useCallback, useEffect, useState } from 'react'
import { bookingsApi } from '../api/bookings.ts'
import { getApiErrorMessage } from '../api/client.ts'
import { ErrorAlert } from '../components/ErrorAlert.tsx'
import { LoadingSkeleton } from '../components/LoadingSkeleton.tsx'
import { SuccessAlert } from '../components/SuccessAlert.tsx'
import type { BookingItem } from '../types/index.ts'
import { formatIstDateTime, formatPaiseToInr } from '../utils/format.ts'
import { useCurrentTime } from '../utils/useCurrentTime.ts'
import { useModalDismiss } from '../utils/useModalDismiss.ts'

function isCancellationEligible(booking: BookingItem, now: Date): boolean {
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
  const [confirmCancelBooking, setConfirmCancelBooking] = useState<BookingItem | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const now = useCurrentTime()
  const closeCancelModal = useCallback(() => setConfirmCancelBooking(null), [])
  const handleCancelBackdropClick = useModalDismiss(
    closeCancelModal,
    cancellingId !== null,
    Boolean(confirmCancelBooking)
  )

  const [reloadCount, setReloadCount] = useState(0)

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
  }, [reloadCount])

  function handleRefresh() {
    setIsLoading(true)
    setError(null)
    setReloadCount(count => count + 1)
  }

  async function handleConfirmCancel() {
    if (!confirmCancelBooking) {
      return
    }
    const bookingId = confirmCancelBooking.id
    setError(null)
    setSuccessMessage(null)
    setCancellingId(bookingId)
    try {
      const updated = await bookingsApi.cancelBooking(bookingId)
      setBookings(prev =>
        prev.map(item => (item.id === bookingId ? { ...item, status: updated.status } : item))
      )
      setConfirmCancelBooking(null)
      setSuccessMessage('Booking cancelled and seats restored.')
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to cancel booking'))
      setConfirmCancelBooking(null)
    } finally {
      setCancellingId(null)
    }
  }

  return (
    <section className="space-y-6">
      <h2 className="text-xl font-semibold text-slate-900">My Bookings</h2>

      {isLoading && <LoadingSkeleton label="Loading bookings..." count={3} layout="stack" />}

      {successMessage && (
        <SuccessAlert message={successMessage} onDismiss={() => setSuccessMessage(null)} />
      )}

      {error && (
        <div className="space-y-2">
          <ErrorAlert message={error} onDismiss={() => setError(null)} />
          <div>
            <button
              type="button"
              onClick={handleRefresh}
              className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"
            >
              Refresh
            </button>
          </div>
        </div>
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
                  {booking.totalPrice === 0 ? 'Free' : formatPaiseToInr(booking.totalPrice)}
                </p>
              </div>

              {isCancellationEligible(booking, now) && (
                <button
                  type="button"
                  disabled={cancellingId === booking.id}
                  onClick={() => setConfirmCancelBooking(booking)}
                  className="cursor-pointer rounded-md border border-red-300 px-3 py-1.5 text-sm font-medium text-red-700 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {cancellingId === booking.id ? 'Cancelling...' : 'Cancel Booking'}
                </button>
              )}
            </article>
          ))}
        </div>
      )}

      {confirmCancelBooking && (
        <div
          onClick={handleCancelBackdropClick}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="cancel-booking-modal-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h3
              id="cancel-booking-modal-title"
              className="text-lg font-semibold text-slate-900"
            >
              Cancel Booking
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              Are you sure you want to cancel your {confirmCancelBooking.tickets}{' '}
              {confirmCancelBooking.tickets === 1 ? 'ticket' : 'tickets'} for{' '}
              <span className="font-medium text-slate-900">
                {confirmCancelBooking.event?.name ?? 'this event'}
              </span>
              ?
            </p>
            <div className="mt-6 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={cancellingId !== null}
                onClick={() => setConfirmCancelBooking(null)}
                className="cursor-pointer rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Keep Booking
              </button>
              <button
                type="button"
                disabled={cancellingId !== null}
                onClick={() => void handleConfirmCancel()}
                className="cursor-pointer rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {cancellingId !== null ? 'Cancelling...' : 'Confirm Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
