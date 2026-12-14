import { useNavigate } from 'react-router-dom'
import type { BookingItem } from '../types/index.ts'
import { formatPaiseToInr } from '../utils/format.ts'
import { useModalDismiss } from '../utils/useModalDismiss.ts'

export interface BookingConfirmationModalProps {
  booking: BookingItem
  eventName: string
  onClose: () => void
}

export function BookingConfirmationModal({
  booking,
  eventName,
  onClose,
}: BookingConfirmationModalProps) {
  const navigate = useNavigate()
  const handleBackdropClick = useModalDismiss(onClose)

  function handleViewBookings() {
    onClose()
    navigate('/bookings')
  }

  return (
    <div
      onClick={handleBackdropClick}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-confirmed-title"
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xl"
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
          <svg
            aria-hidden="true"
            className="h-6 w-6"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M20 6 9 17l-5-5" />
          </svg>
        </div>

        <h3 id="booking-confirmed-title" className="mt-4 text-lg font-semibold text-slate-900">
          Booking Confirmed
        </h3>
        <p className="mt-1 text-sm text-slate-600">
          Your tickets for <span className="font-medium text-slate-900">{eventName}</span> are
          reserved.
        </p>

        <div className="mt-4 space-y-1 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700">
          <div className="flex justify-between">
            <span>Tickets</span>
            <span className="font-semibold text-slate-900">{booking.tickets}</span>
          </div>
          <div className="flex justify-between">
            <span>Total Paid</span>
            <span className="font-semibold text-slate-900">
              {booking.totalPrice === 0 ? (
                <span className="text-emerald-700">Free</span>
              ) : (
                formatPaiseToInr(booking.totalPrice)
              )}
            </span>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"
          >
            Close
          </button>
          <button
            type="button"
            onClick={handleViewBookings}
            className="cursor-pointer rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800"
          >
            View My Bookings
          </button>
        </div>
      </div>
    </div>
  )
}
