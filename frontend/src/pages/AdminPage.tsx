import { useEffect, useState } from 'react'
import { getApiErrorMessage } from '../api/client.ts'
import { eventsApi, type CreateEventPayload, type UpdateEventPayload } from '../api/events.ts'
import { AddSeatsModal } from '../components/AddSeatsModal.tsx'
import { AdminEventForm } from '../components/AdminEventForm.tsx'
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal.tsx'
import { ConfirmResetModal, type ResetModalMode } from '../components/ConfirmResetModal.tsx'
import { ErrorAlert } from '../components/ErrorAlert.tsx'
import { LoadingSkeleton } from '../components/LoadingSkeleton.tsx'
import { SuccessAlert } from '../components/SuccessAlert.tsx'
import type { EventItem, EventStatus } from '../types/index.ts'
import { deriveEventStatus } from '../utils/eventStatus.ts'
import { formatIstDateTime, formatPaiseToInr } from '../utils/format.ts'
import { useCurrentTime } from '../utils/useCurrentTime.ts'

const statusBadgeClasses: Record<EventStatus, string> = {
  Available: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Full: 'bg-amber-50 text-amber-700 border-amber-200',
  Started: 'bg-sky-50 text-sky-700 border-sky-200',
  Ended: 'bg-slate-100 text-slate-600 border-slate-200',
}

export function AdminPage() {
  const [events, setEvents] = useState<EventItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null)
  const [addSeatsEvent, setAddSeatsEvent] = useState<EventItem | null>(null)
  const [deletingEvent, setDeletingEvent] = useState<EventItem | null>(null)
  const [resetModalMode, setResetModalMode] = useState<ResetModalMode | null>(null)
  const [reloadCount, setReloadCount] = useState(0)
  const [isFormOpen, setIsFormOpen] = useState(true)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const now = useCurrentTime()

  useEffect(() => {
    let cancelled = false

    eventsApi
      .searchEvents({})
      .then(data => {
        if (!cancelled) {
          setEvents(data)
        }
      })
      .catch(err => {
        if (!cancelled) {
          setError(getApiErrorMessage(err, 'Unable to load events'))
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

  async function handleCreate(payload: CreateEventPayload): Promise<boolean> {
    setError(null)
    setSuccessMessage(null)
    try {
      const created = await eventsApi.createEvent(payload)
      setEvents(prev => [...prev, created])
      setSuccessMessage(`Event "${created.name}" created.`)
      return true
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to create event'))
      return false
    }
  }

  async function handleUpdate(eventId: string, payload: UpdateEventPayload) {
    setError(null)
    setSuccessMessage(null)
    try {
      const updated = await eventsApi.updateEvent(eventId, payload)
      setEvents(prev => prev.map(item => (item.id === eventId ? updated : item)))
      setEditingEvent(null)
      setSuccessMessage(`Event "${updated.name}" updated.`)
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to update event'))
    }
  }

  function handleSeatsAdded(updated: EventItem) {
    setEvents(prev => prev.map(item => (item.id === updated.id ? updated : item)))
    setAddSeatsEvent(null)
    setSuccessMessage(`Seats updated for "${updated.name}".`)
  }

  function handleDeleted(eventId: string) {
    setEvents(prev => prev.filter(item => item.id !== eventId))
    if (editingEvent?.id === eventId) {
      setEditingEvent(null)
    }
    setDeletingEvent(null)
    setSuccessMessage('Event deleted.')
  }

  function handleResetCleared() {
    setEvents([])
    setEditingEvent(null)
  }

  function handleResetComplete(nextEvents: EventItem[]) {
    const mode = resetModalMode
    setEvents(nextEvents)
    setEditingEvent(null)
    setResetModalMode(null)
    setSuccessMessage(
      mode === 'demo'
        ? `Reset complete and ${nextEvents.length} demo events seeded.`
        : 'All events and bookings have been reset.'
    )
  }

  function handleStartEdit(event: EventItem) {
    setError(null)
    setSuccessMessage(null)
    setEditingEvent(event)
    setIsFormOpen(true)
    window.scrollTo?.({ top: 0, behavior: 'smooth' })
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2 className="text-xl font-semibold text-slate-900">Admin Events</h2>
          {!isLoading && (
            <span className="text-sm font-medium text-slate-500">
              {events.length} {events.length === 1 ? 'event' : 'events'}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsFormOpen(prev => !prev)}
            className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"
          >
            {isFormOpen ? 'Hide Form' : '+ New Event'}
          </button>
          <button
            type="button"
            onClick={() => {
              setSuccessMessage(null)
              setResetModalMode('demo')
            }}
            className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"
          >
            Reset & Add Demo Events
          </button>
          <button
            type="button"
            onClick={() => {
              setSuccessMessage(null)
              setResetModalMode('reset')
            }}
            className="cursor-pointer rounded-lg border border-red-300 bg-white px-3 py-1.5 text-sm font-medium text-red-700 transition-colors hover:bg-red-50"
          >
            Reset Events
          </button>
        </div>
      </div>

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

      {isFormOpen && (
        <AdminEventForm
          key={editingEvent?.id ?? 'new'}
          editingEvent={editingEvent}
          onCreate={handleCreate}
          onUpdate={handleUpdate}
          onCancelEdit={() => setEditingEvent(null)}
          onValidationError={setError}
        />
      )}

      {isLoading ? (
        <LoadingSkeleton label="Loading events..." count={4} layout="grid-2" />
      ) : events.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
          No events created yet.
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {events.map(event => {
            const status = deriveEventStatus(event, now)
            return (
              <article
                key={event.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition-shadow hover:shadow-md"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">
                        {event.eventCode} · {event.category}
                      </p>
                      <h3 className="mt-1 text-base font-semibold text-slate-900">
                        {event.name}
                      </h3>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusBadgeClasses[status]}`}
                    >
                      {status}
                    </span>
                  </div>

                  <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
                    <div>
                      <dt className="text-xs font-medium text-slate-500">Venue</dt>
                      <dd className="text-slate-900">{event.venue}</dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-slate-500">Ticket Price</dt>
                      <dd className="font-medium text-slate-900 tabular-nums">
                        {event.ticketPrice === 0 ? (
                          <span className="text-emerald-700">Free</span>
                        ) : (
                          formatPaiseToInr(event.ticketPrice)
                        )}
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-xs font-medium text-slate-500">Schedule (IST)</dt>
                      <dd className="text-slate-900">
                        {formatIstDateTime(event.dateTime, false)} –{' '}
                        {formatIstDateTime(event.endsAt, false)}
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-xs font-medium text-slate-500">Capacity</dt>
                      <dd className="font-medium text-slate-900 tabular-nums">
                        {event.availableSeats} / {event.totalSeats} seats left
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => setAddSeatsEvent(event)}
                    className="cursor-pointer rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"
                  >
                    Add Seats
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStartEdit(event)}
                    className="cursor-pointer rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingEvent(event)}
                    className="cursor-pointer rounded-lg border border-red-300 px-3 py-1.5 text-sm font-medium text-red-700 transition-colors hover:bg-red-50"
                  >
                    Delete
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}

      {addSeatsEvent && (
        <AddSeatsModal
          event={addSeatsEvent}
          onClose={() => setAddSeatsEvent(null)}
          onSeatsAdded={handleSeatsAdded}
        />
      )}

      {deletingEvent && (
        <ConfirmDeleteModal
          event={deletingEvent}
          onClose={() => setDeletingEvent(null)}
          onDeleted={handleDeleted}
        />
      )}

      {resetModalMode && (
        <ConfirmResetModal
          mode={resetModalMode}
          onClose={() => setResetModalMode(null)}
          onCleared={handleResetCleared}
          onComplete={handleResetComplete}
        />
      )}
    </section>
  )
}
