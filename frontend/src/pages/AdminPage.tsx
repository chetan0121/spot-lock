import { useEffect, useState } from 'react'
import { getApiErrorMessage } from '../api/client.ts'
import { eventsApi, type CreateEventPayload, type UpdateEventPayload } from '../api/events.ts'
import { AdminEventForm } from '../components/AdminEventForm.tsx'
import { ErrorAlert } from '../components/ErrorAlert.tsx'
import { MAX_POSSIBLE_TOTAL_SEATS, type EventItem } from '../types/index.ts'
import { deriveEventStatus } from '../utils/eventStatus.ts'
import { formatIstDateTime, formatPaiseToInr } from '../utils/format.ts'

export function AdminPage() {
  const [events, setEvents] = useState<EventItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null)
  const [seatsToAdd, setSeatsToAdd] = useState<Record<string, string>>({})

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
  }, [])

  async function handleCreate(payload: CreateEventPayload): Promise<boolean> {
    setError(null)
    try {
      const created = await eventsApi.createEvent(payload)
      setEvents(prev => [...prev, created])
      return true
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to create event'))
      return false
    }
  }

  async function handleUpdate(eventId: string, payload: UpdateEventPayload) {
    setError(null)
    try {
      const updated = await eventsApi.updateEvent(eventId, payload)
      setEvents(prev => prev.map(item => (item.id === eventId ? updated : item)))
      setEditingEvent(null)
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to update event'))
    }
  }

  async function handleDelete(eventId: string) {
    setError(null)
    try {
      await eventsApi.deleteEvent(eventId)
      setEvents(prev => prev.filter(item => item.id !== eventId))
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to delete event'))
    }
  }

  async function handleAddSeats(eventId: string) {
    setError(null)
    const raw = seatsToAdd[eventId] ?? ''
    const seats = Number(raw)
    if (!Number.isInteger(seats) || seats < 1) {
      setError('Seats to add must be a whole number of at least 1')
      return
    }
    if (seats > MAX_POSSIBLE_TOTAL_SEATS) {
      setError('Seats to add cannot exceed 10,000,000')
      return
    }

    try {
      const updated = await eventsApi.addSeats(eventId, seats)
      setEvents(prev => prev.map(item => (item.id === eventId ? updated : item)))
      setSeatsToAdd(prev => ({ ...prev, [eventId]: '' }))
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to add seats'))
    }
  }

  return (
    <section className="space-y-6">
      <h2 className="text-xl font-semibold text-slate-900">Admin Events</h2>

      {error && <ErrorAlert message={error} onDismiss={() => setError(null)} />}

      <AdminEventForm
        key={editingEvent?.id ?? 'new'}
        editingEvent={editingEvent}
        onCreate={handleCreate}
        onUpdate={handleUpdate}
        onCancelEdit={() => setEditingEvent(null)}
        onValidationError={setError}
      />

      {isLoading ? (
        <p className="text-sm text-slate-600">Loading events...</p>
      ) : (
        <div className="space-y-3">
          {events.map(event => (
            <article
              key={event.id}
              className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition-shadow hover:shadow-md sm:flex-row sm:items-center"
            >
              <div>
                <p className="text-xs font-medium text-slate-500 uppercase">
                  {event.eventCode} · {event.category} · {deriveEventStatus(event)}
                </p>
                <h3 className="text-base font-semibold text-slate-900">{event.name}</h3>
                <p className="text-sm text-slate-600">
                  {event.venue} · {formatIstDateTime(event.dateTime)} ·{' '}
                  {formatPaiseToInr(event.ticketPrice)} · {event.availableSeats} /{' '}
                  {event.totalSeats} seats
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="sr-only" htmlFor={`add-seats-${event.id}`}>
                  Seats to add for {event.name}
                </label>
                <input
                  id={`add-seats-${event.id}`}
                  type="number"
                  min="1"
                  step="1"
                  placeholder="Seats"
                  value={seatsToAdd[event.id] ?? ''}
                  onChange={e =>
                    setSeatsToAdd(prev => ({ ...prev, [event.id]: e.target.value }))
                  }
                  className="w-20 rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                />
                <button
                  type="button"
                  onClick={() => void handleAddSeats(event.id)}
                  className="cursor-pointer rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"
                >
                  Add Seats
                </button>
                <button
                  type="button"
                  onClick={() => setEditingEvent(event)}
                  className="cursor-pointer rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(event.id)}
                  className="cursor-pointer rounded-md border border-red-300 px-3 py-1.5 text-sm font-medium text-red-700 transition-colors hover:bg-red-50"
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
