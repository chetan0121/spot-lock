import { useState, type FormEvent } from 'react'
import { type CreateEventPayload, type UpdateEventPayload } from '../api/events.ts'
import {
  EVENT_CATEGORIES,
  MAX_POSSIBLE_TOTAL_SEATS,
  MAX_TICKET_PRICE_PAISE_PER_BOOKING,
  type EventItem,
} from '../types/index.ts'
import { parseRupeesToPaise, toIstInputValue, toIstIsoString } from '../utils/format.ts'

export interface AdminEventFormProps {
  editingEvent: EventItem | null
  onCreate: (payload: CreateEventPayload) => Promise<boolean>
  onUpdate: (eventId: string, payload: UpdateEventPayload) => Promise<void>
  onCancelEdit: () => void
  onValidationError: (message: string | null) => void
}

export function AdminEventForm({
  editingEvent,
  onCreate,
  onUpdate,
  onCancelEdit,
  onValidationError,
}: AdminEventFormProps) {
  const [eventCode, setEventCode] = useState(editingEvent?.eventCode ?? '')
  const [name, setName] = useState(editingEvent?.name ?? '')
  const [venue, setVenue] = useState(editingEvent?.venue ?? '')
  const [category, setCategory] = useState<string>(editingEvent?.category ?? '')
  const [dateTimeInput, setDateTimeInput] = useState(
    editingEvent ? toIstInputValue(editingEvent.dateTime) : ''
  )
  const [endsAtInput, setEndsAtInput] = useState(
    editingEvent ? toIstInputValue(editingEvent.endsAt) : ''
  )
  const [priceRupees, setPriceRupees] = useState(
    editingEvent ? String(editingEvent.ticketPrice / 100) : ''
  )
  const [totalSeats, setTotalSeats] = useState(
    editingEvent ? String(editingEvent.totalSeats) : ''
  )
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    onValidationError(null)

    if (
      !eventCode.trim() ||
      !name.trim() ||
      !venue.trim() ||
      !category ||
      !dateTimeInput ||
      !endsAtInput ||
      priceRupees.trim() === ''
    ) {
      onValidationError('All event fields are required')
      return
    }

    const startIso = toIstIsoString(dateTimeInput)
    const endIso = toIstIsoString(endsAtInput)
    if (new Date(startIso) <= new Date()) {
      onValidationError('Start time must be in the future')
      return
    }
    if (new Date(endIso) <= new Date(startIso)) {
      onValidationError('End time must be after start time')
      return
    }

    const ticketPrice = parseRupeesToPaise(priceRupees)
    if (ticketPrice === null) {
      onValidationError(
        'Ticket price must be a non-negative amount with at most 2 decimal places'
      )
      return
    }
    if (ticketPrice > MAX_TICKET_PRICE_PAISE_PER_BOOKING) {
      onValidationError('Ticket price cannot exceed ₹1,00,000.00')
      return
    }

    const basePayload: UpdateEventPayload = {
      eventCode: eventCode.trim(),
      name: name.trim(),
      venue: venue.trim(),
      category,
      dateTime: startIso,
      endsAt: endIso,
      ticketPrice,
    }

    setIsSubmitting(true)
    try {
      if (editingEvent) {
        await onUpdate(editingEvent.id, basePayload)
      } else {
        const parsedSeats = totalSeats.trim() === '' ? NaN : Number(totalSeats.trim())
        if (!Number.isInteger(parsedSeats) || parsedSeats < 1) {
          onValidationError('Total seats must be a whole number of at least 1')
          return
        }
        if (parsedSeats > MAX_POSSIBLE_TOTAL_SEATS) {
          onValidationError('Total seats cannot exceed 10,000,000')
          return
        }
        const created = await onCreate({ ...basePayload, totalSeats: parsedSeats })
        if (created) {
          setEventCode('')
          setName('')
          setVenue('')
          setCategory('')
          setDateTimeInput('')
          setEndsAtInput('')
          setPriceRupees('')
          setTotalSeats('')
        }
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form
      noValidate
      onSubmit={e => void handleSubmit(e)}
      className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
    >
      <h3 className="text-base font-semibold text-slate-900">
        {editingEvent ? 'Edit Event' : 'Create Event'}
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
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:border-slate-500 focus:outline-none"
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
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:border-slate-500 focus:outline-none"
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
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:border-slate-500 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="admin-category" className="block text-xs font-medium text-slate-700">
            Category
          </label>
          <select
            id="admin-category"
            value={category}
            onChange={e => setCategory(e.target.value)}
            className="mt-1 w-full cursor-pointer rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-slate-500 focus:outline-none"
          >
            <option value="">Select category</option>
            {EVENT_CATEGORIES.map(item => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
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
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:border-slate-500 focus:outline-none"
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
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:border-slate-500 focus:outline-none"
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
            step="0.01"
            value={priceRupees}
            onChange={e => setPriceRupees(e.target.value)}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:border-slate-500 focus:outline-none"
          />
        </div>

        {!editingEvent && (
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
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:border-slate-500 focus:outline-none"
            />
          </div>
        )}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="submit"
          disabled={isSubmitting}
          className="cursor-pointer rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {editingEvent ? 'Save Changes' : 'Create Event'}
        </button>
        {editingEvent && (
          <button
            type="button"
            onClick={onCancelEdit}
            className="cursor-pointer rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"
          >
            Cancel Edit
          </button>
        )}
      </div>
    </form>
  )
}
