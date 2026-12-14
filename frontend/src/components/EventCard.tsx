import type { EventItem, EventStatus } from '../types/index.ts'
import { deriveEventStatus } from '../utils/eventStatus.ts'
import { formatIstDateTime, formatPaiseToInr } from '../utils/format.ts'
import { useCurrentTime } from '../utils/useCurrentTime.ts'

export interface EventCardProps {
  event: EventItem
  onBookClick?: (event: EventItem) => void
}

const statusBadgeClasses: Record<EventStatus, string> = {
  Available: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Full: 'bg-amber-50 text-amber-700 border-amber-200',
  Started: 'bg-sky-50 text-sky-700 border-sky-200',
  Ended: 'bg-slate-100 text-slate-600 border-slate-200',
}

const bookButtonLabels: Record<EventStatus, string> = {
  Available: 'Book Tickets',
  Full: 'Sold Out',
  Started: 'Event Started',
  Ended: 'Event Ended',
}

export function EventCard({ event, onBookClick }: EventCardProps) {
  const now = useCurrentTime()
  const status = deriveEventStatus(event, now)

  return (
    <article className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition-shadow hover:shadow-md">
      <div>
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">
              {event.eventCode} · {event.category}
            </p>
            <h3 className="mt-1 text-base font-semibold text-slate-900">{event.name}</h3>
          </div>
          <span
            className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusBadgeClasses[status]}`}
          >
            {status}
          </span>
        </div>

        <dl className="mt-4 space-y-1.5 text-sm text-slate-600">
          <div>
            <dt className="inline font-medium text-slate-700">Venue: </dt>
            <dd className="inline">{event.venue}</dd>
          </div>
          <div>
            <dt className="inline font-medium text-slate-700">Starts: </dt>
            <dd className="inline">{formatIstDateTime(event.dateTime)}</dd>
          </div>
          <div>
            <dt className="inline font-medium text-slate-700">Ends: </dt>
            <dd className="inline">{formatIstDateTime(event.endsAt)}</dd>
          </div>
          <div>
            <dt className="inline font-medium text-slate-700">Price: </dt>
            <dd className="inline">
              {event.ticketPrice === 0 ? (
                <span className="font-medium text-emerald-700">Free</span>
              ) : (
                formatPaiseToInr(event.ticketPrice)
              )}
            </dd>
          </div>
          <div>
            <dt className="inline font-medium text-slate-700">Seats: </dt>
            <dd className="inline">
              {event.availableSeats} / {event.totalSeats} seats left
            </dd>
          </div>
        </dl>
      </div>

      {onBookClick && (
        <button
          type="button"
          disabled={status !== 'Available'}
          onClick={() => onBookClick(event)}
          className="mt-4 w-full cursor-pointer rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
        >
          {bookButtonLabels[status]}
        </button>
      )}
    </article>
  )
}
