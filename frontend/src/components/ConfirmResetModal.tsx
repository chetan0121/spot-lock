import { useState } from 'react'
import { adminApi } from '../api/admin.ts'
import { getApiErrorMessage } from '../api/client.ts'
import { eventsApi } from '../api/events.ts'
import type { EventItem } from '../types/index.ts'
import { useModalDismiss } from '../utils/useModalDismiss.ts'
import { ErrorAlert } from './ErrorAlert.tsx'

export type ResetModalMode = 'reset' | 'demo'

export interface ConfirmResetModalProps {
  mode: ResetModalMode
  onClose: () => void
  onCleared: () => void
  onComplete: (events: EventItem[]) => void
}

export function ConfirmResetModal({
  mode,
  onClose,
  onCleared,
  onComplete,
}: ConfirmResetModalProps) {
  const [error, setError] = useState<string | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const handleBackdropClick = useModalDismiss(onClose, isProcessing)

  const isDemo = mode === 'demo'

  async function handleConfirm() {
    setError(null)
    setIsProcessing(true)
    try {
      await adminApi.resetEvents()
      onCleared()

      if (!isDemo) {
        onComplete([])
        return
      }

      await adminApi.seedDemoEvents()
      const refreshed = await eventsApi.searchEvents({})
      onComplete(refreshed)
    } catch (err) {
      setError(
        getApiErrorMessage(
          err,
          isDemo ? 'Unable to reset and seed demo events' : 'Unable to reset events'
        )
      )
    } finally {
      setIsProcessing(false)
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
        aria-labelledby="reset-events-modal-title"
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
      >
        <h3 id="reset-events-modal-title" className="text-lg font-semibold text-slate-900">
          {isDemo ? 'Reset & Add Demo Events' : 'Reset All Events'}
        </h3>
        <p className="mt-1 text-sm text-slate-600">
          {isDemo
            ? 'This will permanently delete all existing events and bookings, then seed a fresh Indian/IST demo event set.'
            : 'This will permanently delete all events and their associated bookings. Users and admin accounts will remain intact.'}
        </p>

        {error && (
          <div className="mt-4">
            <ErrorAlert message={error} onDismiss={() => setError(null)} />
          </div>
        )}

        <div className="mt-6 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isProcessing}
            className="cursor-pointer rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isProcessing}
            className="cursor-pointer rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isProcessing
              ? isDemo
                ? 'Seeding Demo...'
                : 'Resetting...'
              : isDemo
                ? 'Confirm & Seed Demo'
                : 'Confirm Reset'}
          </button>
        </div>
      </div>
    </div>
  )
}
