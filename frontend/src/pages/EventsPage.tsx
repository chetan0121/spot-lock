import { useEffect, useRef, useState } from 'react'
import { getApiErrorMessage } from '../api/client.ts'
import { eventsApi, type EventSearchFilters } from '../api/events.ts'
import { BookingConfirmationModal } from '../components/BookingConfirmationModal.tsx'
import { BookingModal } from '../components/BookingModal.tsx'
import { ErrorAlert } from '../components/ErrorAlert.tsx'
import { EventCard } from '../components/EventCard.tsx'
import { EventFilters } from '../components/EventFilters.tsx'
import { LoadingSkeleton } from '../components/LoadingSkeleton.tsx'
import type { BookingItem, EventItem } from '../types/index.ts'

interface ConfirmedBookingState {
  booking: BookingItem
  eventName: string
}

export function EventsPage() {
  const [events, setEvents] = useState<EventItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSearching, setIsSearching] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null)
  const [confirmedBooking, setConfirmedBooking] = useState<ConfirmedBookingState | null>(null)
  const [isSearchMode, setIsSearchMode] = useState(false)
  const requestIdRef = useRef(0)
  const [reloadCount, setReloadCount] = useState(0)

  useEffect(() => {
    const requestId = ++requestIdRef.current

    eventsApi
      .listUpcoming()
      .then(data => {
        if (requestId === requestIdRef.current) {
          setEvents(data)
        }
      })
      .catch(err => {
        if (requestId === requestIdRef.current) {
          setError(getApiErrorMessage(err, 'Unable to load events'))
        }
      })
      .finally(() => {
        if (requestId === requestIdRef.current) {
          setIsLoading(false)
        }
      })

    return () => {
      requestIdRef.current += 1
    }
  }, [reloadCount])

  function handleRefresh() {
    setIsLoading(true)
    setIsSearchMode(false)
    setError(null)
    setReloadCount(count => count + 1)
  }

  async function handleSearch(filters: EventSearchFilters) {
    const requestId = ++requestIdRef.current
    setIsSearchMode(true)
    setIsSearching(true)
    setIsLoading(true)
    setError(null)
    try {
      const data = await eventsApi.searchEvents(filters)
      if (requestId === requestIdRef.current) {
        setEvents(data)
      }
    } catch (err) {
      if (requestId === requestIdRef.current) {
        setError(getApiErrorMessage(err, 'Unable to search events'))
      }
    } finally {
      if (requestId === requestIdRef.current) {
        setIsSearching(false)
        setIsLoading(false)
      }
    }
  }

  async function handleReset() {
    await handleSearch({})
  }

  function handleBooked(booking: BookingItem) {
    const bookedEventName = selectedEvent?.name ?? 'Event'
    setEvents(prev =>
      prev.map(item =>
        item.id === booking.eventId
          ? { ...item, availableSeats: Math.max(0, item.availableSeats - booking.tickets) }
          : item
      )
    )
    setSelectedEvent(null)
    setConfirmedBooking({ booking, eventName: bookedEventName })
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Events</h2>
          {!isLoading && (
            <p className="text-xs text-slate-500">
              {isSearchMode ? 'Showing all matching events' : 'Showing upcoming events'}
            </p>
          )}
        </div>
        {!isLoading && (
          <span className="text-sm font-medium text-slate-500">
            {events.length} {events.length === 1 ? 'event' : 'events'}
          </span>
        )}
      </div>

      <EventFilters
        onSearch={filters => void handleSearch(filters)}
        onReset={() => void handleReset()}
        isSearching={isSearching}
      />

      {isLoading && <LoadingSkeleton label="Loading events..." count={3} layout="grid-3" />}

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

      {!isLoading && !error && events.length === 0 && (
        <p className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
          No events found.
        </p>
      )}

      {!isLoading && events.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {events.map(event => (
            <EventCard key={event.id} event={event} onBookClick={setSelectedEvent} />
          ))}
        </div>
      )}

      {selectedEvent && (
        <BookingModal
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onBooked={handleBooked}
        />
      )}

      {confirmedBooking && (
        <BookingConfirmationModal
          booking={confirmedBooking.booking}
          eventName={confirmedBooking.eventName}
          onClose={() => setConfirmedBooking(null)}
        />
      )}
    </section>
  )
}
