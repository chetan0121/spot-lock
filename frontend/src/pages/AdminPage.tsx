import { useEffect, useState, type FormEvent } from 'react'
import { getApiErrorMessage } from '../api/client.ts'
import { eventsApi } from '../api/events.ts'
import type { EventItem } from '../types/index.ts'
import { deriveEventStatus } from '../utils/eventStatus.ts'
import { formatIstDateTime, formatPaiseToInr } from '../utils/format.ts'

function toIstInputValue(isoString: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date(isoString))

  const get = (type: string) => parts.find(p => p.type === type)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`
}

function toIstIsoString(localInput: string): string {
  return localInput.length === 16 ? `${localInput}:00+05:30` : `${localInput}+05:30`
}

export function AdminPage() {
  const [events, setEvents] = useState<EventItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)

  const [eventCode, setEventCode] = useState('')
  const [name, setName] = useState('')
  const [venue, setVenue] = useState('')
  const [category, setCategory] = useState('')
  const [dateTimeInput, setDateTimeInput] = useState('')
  const [endsAtInput, setEndsAtInput] = useState('')
  const [priceRupees, setPriceRupees] = useState('')
  const [totalSeats, setTotalSeats] = useState('')
  const [seatsToAdd, setSeatsToAdd] = useState<Record<string, string>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)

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

  function resetForm() {
    setEditingId(null)
    setEventCode('')
    setName('')
    setVenue('')
    setCategory('')
    setDateTimeInput('')
    setEndsAtInput('')
    setPriceRupees('')
    setTotalSeats('')
  }

  function startEdit(event: EventItem) {
    setError(null)
    setEditingId(event.id)
    setEventCode(event.eventCode)
    setName(event.name)
    setVenue(event.venue)
    setCategory(event.category)
    setDateTimeInput(toIstInputValue(event.dateTime))
    setEndsAtInput(toIstInputValue(event.endsAt))
    setPriceRupees(String(event.ticketPrice / 100))
    setTotalSeats(String(event.totalSeats))
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)

    if (
      !eventCode.trim() ||
      !name.trim() ||
      !venue.trim() ||
      !category.trim() ||
      !dateTimeInput ||
      !endsAtInput ||
      priceRupees === ''
    ) {
      setError('All event fields are required')
      return
    }

    const startIso = toIstIsoString(dateTimeInput)
    const endIso = toIstIsoString(endsAtInput)
    if (new Date(endIso) <= new Date(startIso)) {
      setError('End time must be after start time')
      return
    }

    const ticketPrice = Math.round(Number(priceRupees) * 100)
    if (!Number.isInteger(ticketPrice) || ticketPrice < 0) {
      setError('Ticket price must be a valid non-negative amount')
      return
    }

    setIsSubmitting(true)
    try {
      const basePayload = {
        eventCode: eventCode.trim(),
        name: name.trim(),
        venue: venue.trim(),
        category: category.trim(),
        dateTime: startIso,
        endsAt: endIso,
        ticketPrice,
      }

      if (editingId) {
        const updated = await eventsApi.updateEvent(editingId, basePayload)
        setEvents(prev => prev.map(item => (item.id === editingId ? updated : item)))
        resetForm()
      } else {
        const parsedSeats = Number(totalSeats)
        if (!Number.isInteger(parsedSeats) || parsedSeats < 1) {
          setError('Total seats must be a whole number of at least 1')
          setIsSubmitting(false)
          return
        }
        const created = await eventsApi.createEvent({
          ...basePayload,
          totalSeats: parsedSeats,
        })
        setEvents(prev => [...prev, created])
        resetForm()
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to save event'))
    } finally {
      setIsSubmitting(false)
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

      {error && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <form
        noValidate
        onSubmit={e => void handleSubmit(e)}
        className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 shadow-xs"
      >
        <h3 className="text-base font-semibold text-slate-900">
          {editingId ? 'Edit Event' : 'Create Event'}
        </h3>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="admin-code" className="block text-xs font-medium text-slate-700">
              Event Code
            </label>
            <input
              id="admin-code"
              type="text"
              value={eventCode}
              onChange={e => setEventCode(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="admin-name" className="block text-xs font-medium text-slate-700">
              Event Name
            </label>
            <input
              id="admin-name"
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="admin-venue" className="block text-xs font-medium text-slate-700">
              Venue
            </label>
            <input
              id="admin-venue"
              type="text"
              value={venue}
              onChange={e => setVenue(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="admin-category"
              className="block text-xs font-medium text-slate-700"
            >
              Category
            </label>
            <input
              id="admin-category"
              type="text"
              value={category}
              onChange={e => setCategory(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="admin-start" className="block text-xs font-medium text-slate-700">
              Start Time (IST)
            </label>
            <input
              id="admin-start"
              type="datetime-local"
              value={dateTimeInput}
              onChange={e => setDateTimeInput(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="admin-end" className="block text-xs font-medium text-slate-700">
              End Time (IST)
            </label>
            <input
              id="admin-end"
              type="datetime-local"
              value={endsAtInput}
              onChange={e => setEndsAtInput(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="admin-price" className="block text-xs font-medium text-slate-700">
              Price (INR)
            </label>
            <input
              id="admin-price"
              type="number"
              min="0"
              step="1"
              value={priceRupees}
              onChange={e => setPriceRupees(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>

          {!editingId && (
            <div>
              <label htmlFor="admin-seats" className="block text-xs font-medium text-slate-700">
                Total Seats
              </label>
              <input
                id="admin-seats"
                type="number"
                min="1"
                step="1"
                value={totalSeats}
                onChange={e => setTotalSeats(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {editingId ? 'Save Changes' : 'Create Event'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Cancel Edit
            </button>
          )}
        </div>
      </form>

      {isLoading ? (
        <p className="text-sm text-slate-600">Loading events...</p>
      ) : (
        <div className="space-y-3">
          {events.map(event => (
            <article
              key={event.id}
              className="flex flex-col justify-between gap-4 rounded-lg border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center"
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
                  className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  Add Seats
                </button>
                <button
                  type="button"
                  onClick={() => startEdit(event)}
                  className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(event.id)}
                  className="rounded-md border border-red-300 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50"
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
