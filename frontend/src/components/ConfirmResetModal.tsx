import { useState } from 'react'
import { adminApi } from '../api/admin.ts'
import { getApiErrorMessage } from '../api/client.ts'
import { ErrorAlert } from './ErrorAlert.tsx'

export interface ConfirmResetModalProps {
  onClose: () => void
  onResetComplete: () => void
}

export function ConfirmResetModal({ onClose, onResetComplete }: ConfirmResetModalProps) {
  const [error, setError] = useState<string | null>(null)
  const [isResetting, setIsResetting] = useState(false)

  async function handleConfirm() {
    setError(null)
    setIsResetting(true)
    try {
      await adminApi.resetEvents()
      onResetComplete()
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to reset events'))
    } finally {
      setIsResetting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="reset-events-modal-title"
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
      >
        <h3 id="reset-events-modal-title" className="text-lg font-semibold text-slate-900">
          Reset All Events
        </h3>
        <p className="mt-1 text-sm text-slate-600">
          This will permanently delete all events and their associated bookings. Users and admin
          accounts will remain intact.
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
            disabled={isResetting}
            className="cursor-pointer rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isResetting}
            className="cursor-pointer rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isResetting ? 'Resetting...' : 'Confirm Reset'}
          </button>
        </div>
      </div>
    </div>
  )
}
