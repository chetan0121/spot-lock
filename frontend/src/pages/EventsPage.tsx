import { useEffect, useState } from 'react'
import { getApiErrorMessage } from '../api/client.ts'
import { eventsApi, type EventSearchFilters } from '../api/events.ts'
import { EventCard } from '../components/EventCard.tsx'
import { EventFilters } from '../components/EventFilters.tsx'
import type { EventItem } from '../types/index.ts'

export function EventsPage() {
  const [events, setEvents] = useState<EventItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    eventsApi
      .listUpcoming()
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

  async function handleSearch(filters: EventSearchFilters) {
    setIsLoading(true)
    setError(null)
    try {
      const data = await eventsApi.searchEvents(filters)
      setEvents(data)
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to search events'))
    } finally {
      setIsLoading(false)
    }
  }

  async function handleReset() {
    setIsLoading(true)
    setError(null)
    try {
      const data = await eventsApi.listUpcoming()
      setEvents(data)
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load events'))
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <section className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-slate-900">Events</h2>
      </div>

      <EventFilters
        onSearch={filters => void handleSearch(filters)}
        onReset={() => void handleReset()}
        isSearching={isLoading}
      />

      {isLoading && <p className="text-sm text-slate-600">Loading events...</p>}

      {error && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      {!isLoading && !error && events.length === 0 && (
        <p className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
          No events found.
        </p>
      )}

      {!isLoading && !error && events.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {events.map(event => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      )}
    </section>
  )
}
