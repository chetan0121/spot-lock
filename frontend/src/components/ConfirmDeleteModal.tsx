import { useState } from 'react'
import { getApiErrorMessage } from '../api/client.ts'
import { eventsApi } from '../api/events.ts'
import { ErrorAlert } from './ErrorAlert.tsx'
import type { EventItem } from '../types/index.ts'
import { useModalDismiss } from '../utils/useModalDismiss.ts'

export interface ConfirmDeleteModalProps {
  event: EventItem
  onClose: () => void
  onDeleted: (eventId: string) => void
}

export function ConfirmDeleteModal({ event, onClose, onDeleted }: ConfirmDeleteModalProps) {
  const [error, setError] = useState<string | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const handleBackdropClick = useModalDismiss(onClose, isDeleting)

  async function handleConfirm() {
    setError(null)
    setIsDeleting(true)
    try {
      await eventsApi.deleteEvent(event.id)
      onDeleted(event.id)
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to delete event'))
    } finally {
      setIsDeleting(false)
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
        aria-labelledby="delete-event-modal-title"
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 id="delete-event-modal-title" className="text-lg font-semibold text-slate-900">
              Delete Event
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              Are you sure you want to delete{' '}
              <span className="font-medium text-slate-900">{event.name}</span> (
              {event.eventCode}
              )? This action cannot be undone.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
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

        <div className="mt-4 space-y-4">
          {error && <ErrorAlert message={error} onDismiss={() => setError(null)} />}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => void handleConfirm()}
              className="cursor-pointer rounded-lg bg-red-600 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isDeleting ? 'Deleting...' : 'Confirm Delete'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
