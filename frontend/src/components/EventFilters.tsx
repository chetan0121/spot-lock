import { useState, type FormEvent } from 'react'
import type { EventSearchFilters } from '../api/events.ts'
import type { EventStatus } from '../types/index.ts'

export interface EventFiltersProps {
  onSearch: (filters: EventSearchFilters) => void
  onReset: () => void
  isSearching?: boolean
}

const ALL_STATUSES: EventStatus[] = ['Available', 'Full', 'Started', 'Done']

export function EventFilters({ onSearch, onReset, isSearching = false }: EventFiltersProps) {
  const [name, setName] = useState('')
  const [venue, setVenue] = useState('')
  const [category, setCategory] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [minPriceRupees, setMinPriceRupees] = useState('')
  const [maxPriceRupees, setMaxPriceRupees] = useState('')
  const [statuses, setStatuses] = useState<EventStatus[]>([])

  function toggleStatus(status: EventStatus) {
    setStatuses(prev =>
      prev.includes(status) ? prev.filter(item => item !== status) : [...prev, status]
    )
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const filters: EventSearchFilters = {}
    if (name.trim()) filters.name = name.trim()
    if (venue.trim()) filters.venue = venue.trim()
    if (category.trim()) filters.category = category.trim()
    if (startDate) filters.startDate = `${startDate}T00:00:00+05:30`
    if (endDate) filters.endDate = `${endDate}T23:59:59.999+05:30`
    if (minPriceRupees !== '') filters.minPrice = Math.round(Number(minPriceRupees) * 100)
    if (maxPriceRupees !== '') filters.maxPrice = Math.round(Number(maxPriceRupees) * 100)
    if (statuses.length > 0) filters.status = statuses

    onSearch(filters)
  }

  function handleReset() {
    setName('')
    setVenue('')
    setCategory('')
    setStartDate('')
    setEndDate('')
    setMinPriceRupees('')
    setMaxPriceRupees('')
    setStatuses([])
    onReset()
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-lg border border-slate-200 bg-white p-4 shadow-xs"
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="filter-name" className="block text-xs font-medium text-slate-700">
            Event Name
          </label>
          <input
            id="filter-name"
            type="text"
            value={name}
            onChange={e => setName(e.target.value)}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
          />
        </div>

        <div>
          <label htmlFor="filter-venue" className="block text-xs font-medium text-slate-700">
            Venue
          </label>
          <input
            id="filter-venue"
            type="text"
            value={venue}
            onChange={e => setVenue(e.target.value)}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
          />
        </div>

        <div>
          <label htmlFor="filter-category" className="block text-xs font-medium text-slate-700">
            Category
          </label>
          <input
            id="filter-category"
            type="text"
            value={category}
            onChange={e => setCategory(e.target.value)}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
          />
        </div>

        <div>
          <label
            htmlFor="filter-start-date"
            className="block text-xs font-medium text-slate-700"
          >
            From Date
          </label>
          <input
            id="filter-start-date"
            type="date"
            value={startDate}
            onChange={e => setStartDate(e.target.value)}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
          />
        </div>

        <div>
          <label htmlFor="filter-end-date" className="block text-xs font-medium text-slate-700">
            To Date
          </label>
          <input
            id="filter-end-date"
            type="date"
            value={endDate}
            onChange={e => setEndDate(e.target.value)}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
          />
        </div>

        <div>
          <label
            htmlFor="filter-min-price"
            className="block text-xs font-medium text-slate-700"
          >
            Min Price (INR)
          </label>
          <input
            id="filter-min-price"
            type="number"
            min="0"
            step="1"
            value={minPriceRupees}
            onChange={e => setMinPriceRupees(e.target.value)}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
          />
        </div>

        <div>
          <label
            htmlFor="filter-max-price"
            className="block text-xs font-medium text-slate-700"
          >
            Max Price (INR)
          </label>
          <input
            id="filter-max-price"
            type="number"
            min="0"
            step="1"
            value={maxPriceRupees}
            onChange={e => setMaxPriceRupees(e.target.value)}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-3">
        <fieldset className="flex flex-wrap items-center gap-4">
          <legend className="sr-only">Status</legend>
          {ALL_STATUSES.map(status => (
            <label
              key={status}
              className="inline-flex items-center gap-1.5 text-sm text-slate-700"
            >
              <input
                type="checkbox"
                checked={statuses.includes(status)}
                onChange={() => toggleStatus(status)}
                className="rounded border-slate-300"
              />
              {status}
            </label>
          ))}
        </fieldset>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            disabled={isSearching}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
          >
            Reset
          </button>
          <button
            type="submit"
            disabled={isSearching}
            className="rounded-md bg-slate-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {isSearching ? 'Searching...' : 'Search'}
          </button>
        </div>
      </div>
    </form>
  )
}
