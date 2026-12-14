import { useState, type FormEvent } from 'react'
import { getApiErrorMessage } from '../api/client.ts'
import { eventsApi } from '../api/events.ts'
import { ErrorAlert } from './ErrorAlert.tsx'
import { MAX_POSSIBLE_TOTAL_SEATS, type EventItem } from '../types/index.ts'
import { useModalDismiss } from '../utils/useModalDismiss.ts'

export interface AddSeatsModalProps {
  event: EventItem
  onClose: () => void
  onSeatsAdded: (updatedEvent: EventItem) => void
}

function clampSeats(raw: string, maxSeats: number): number {
  const parsed = Number(raw)
  if (raw.trim() === '' || Number.isNaN(parsed)) {
    return 0
  }
  return Math.max(0, Math.min(maxSeats, Math.trunc(parsed)))
}

export function AddSeatsModal({ event, onClose, onSeatsAdded }: AddSeatsModalProps) {
  const [seatsInput, setSeatsInput] = useState('1')
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const handleBackdropClick = useModalDismiss(onClose, isSubmitting)

  const maxAddable = Math.max(0, MAX_POSSIBLE_TOTAL_SEATS - event.totalSeats)
  const parsedSeats = Number(seatsInput)
  const isValidInteger =
    seatsInput.trim() !== '' && Number.isInteger(parsedSeats) && parsedSeats >= 1
  const previewAdd = isValidInteger ? parsedSeats : 0
  const numericCurrent = clampSeats(seatsInput, maxAddable)

  function handleBlur() {
    setSeatsInput(String(clampSeats(seatsInput, maxAddable)))
  }

  function handleStep(delta: number) {
    setError(null)
    const next = Math.max(0, Math.min(maxAddable, numericCurrent + delta))
    setSeatsInput(String(next))
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)

    if (!isValidInteger) {
      setError('Seats to add must be a whole number of at least 1')
      return
    }

    if (parsedSeats > maxAddable) {
      setError('Total seats cannot exceed 10,000,000')
      return
    }

    setIsSubmitting(true)
    try {
      const updated = await eventsApi.addSeats(event.id, parsedSeats)
      onSeatsAdded(updated)
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to add seats'))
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
        aria-labelledby="add-seats-modal-title"
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 id="add-seats-modal-title" className="text-lg font-semibold text-slate-900">
              Add Seats
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              {event.name} ({event.eventCode})
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Current capacity: {event.availableSeats} / {event.totalSeats} seats left
            </p>
          </div>
          <button
            type="button"
            aria-label="Close modal"
            disabled={isSubmitting}
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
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

        <form noValidate onSubmit={e => void handleSubmit(e)} className="mt-5 space-y-5">
          {error && <ErrorAlert message={error} onDismiss={() => setError(null)} />}

          <div>
            <label
              htmlFor="add-seats-count"
              className="block text-sm font-medium text-slate-700"
            >
              Seats to Add
            </label>
            <div className="mt-2 inline-flex w-full items-center rounded-xl border border-slate-300 bg-slate-50 p-1">
              <button
                type="button"
                aria-label="Decrease seats"
                onClick={() => handleStep(-1)}
                disabled={numericCurrent <= 0 || isSubmitting}
                className="flex h-9 w-10 cursor-pointer items-center justify-center rounded-lg bg-white text-lg font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
              >
                −
              </button>
              <input
                id="add-seats-count"
                type="number"
                min="1"
                max={maxAddable}
                step="1"
                value={seatsInput}
                onChange={e => setSeatsInput(e.target.value)}
                onBlur={handleBlur}
                className="w-full [appearance:textfield] bg-transparent text-center text-base font-semibold text-slate-900 tabular-nums focus:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
              />
              <button
                type="button"
                aria-label="Increase seats"
                onClick={() => handleStep(1)}
                disabled={numericCurrent >= maxAddable || isSubmitting}
                className="flex h-9 w-10 cursor-pointer items-center justify-center rounded-lg bg-white text-lg font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
              >
                +
              </button>
            </div>
          </div>

          <div className="space-y-1 rounded-xl bg-slate-50 px-4 py-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-600">New Total Seats</span>
              <span className="font-semibold text-slate-900 tabular-nums">
                {event.totalSeats + previewAdd}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">New Available Seats</span>
              <span className="font-semibold text-slate-900 tabular-nums">
                {event.availableSeats + previewAdd}
              </span>
            </div>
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
              {isSubmitting ? 'Adding...' : 'Confirm Add Seats'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
