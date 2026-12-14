export interface SuccessAlertProps {
  message: string
  onDismiss: () => void
}

export function SuccessAlert({ message, onDismiss }: SuccessAlertProps) {
  return (
    <div
      role="status"
      className="flex items-start justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800"
    >
      <span>{message}</span>
      <button
        type="button"
        aria-label="Dismiss message"
        onClick={onDismiss}
        className="shrink-0 cursor-pointer rounded-md p-0.5 text-emerald-600 transition-colors hover:bg-emerald-100 hover:text-emerald-900"
      >
        <svg
          aria-hidden="true"
          className="h-4 w-4"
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
  )
}
