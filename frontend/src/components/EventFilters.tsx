import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { EventSearchFilters } from '../api/events.ts'
import { ErrorAlert } from './ErrorAlert.tsx'
import {
  EVENT_CATEGORIES,
  MAX_TICKET_PRICE_PAISE_PER_BOOKING,
  type EventStatus,
} from '../types/index.ts'
import { parseRupeesToPaise } from '../utils/format.ts'

export interface EventFiltersProps {
  onSearch: (filters: EventSearchFilters) => void
  onReset: () => void
  isSearching?: boolean
}

const ALL_STATUSES: EventStatus[] = ['Available', 'Full', 'Started', 'Ended']

export function EventFilters({ onSearch, onReset, isSearching = false }: EventFiltersProps) {
  const [isExpanded, setIsExpanded] = useState(false)
  const [statusOpen, setStatusOpen] = useState(false)
  const [name, setName] = useState('')
  const [venue, setVenue] = useState('')
  const [category, setCategory] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [minPriceRupees, setMinPriceRupees] = useState('')
  const [maxPriceRupees, setMaxPriceRupees] = useState('')
  const [statuses, setStatuses] = useState<EventStatus[]>([...ALL_STATUSES])
  const [validationError, setValidationError] = useState<string | null>(null)
  const statusMenuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (statusMenuRef.current && !statusMenuRef.current.contains(event.target as Node)) {
        setStatusOpen(false)
      }
    }

    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [])

  const hasCustomStatus = statuses.length > 0 && statuses.length < ALL_STATUSES.length
  const activeAdvancedCount =
    [venue, category, startDate, endDate, minPriceRupees, maxPriceRupees].filter(Boolean)
      .length + (hasCustomStatus ? 1 : 0)

  const statusButtonLabel =
    statuses.length === ALL_STATUSES.length
      ? `Status: All (${ALL_STATUSES.length})`
      : statuses.length === 0
        ? 'Status: Any'
        : `Status: ${statuses.join(', ')}`

  function toggleStatus(status: EventStatus) {
    setStatuses(prev =>
      prev.includes(status) ? prev.filter(item => item !== status) : [...prev, status]
    )
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setStatusOpen(false)
    setValidationError(null)

    if (startDate && endDate && startDate > endDate) {
      setValidationError('From date cannot be after to date')
      return
    }

    const minTrimmed = minPriceRupees.trim()
    const maxTrimmed = maxPriceRupees.trim()
    const minPaise = minTrimmed !== '' ? parseRupeesToPaise(minTrimmed) : undefined
    const maxPaise = maxTrimmed !== '' ? parseRupeesToPaise(maxTrimmed) : undefined
    if (
      (minPaise !== undefined &&
        (minPaise === null || minPaise > MAX_TICKET_PRICE_PAISE_PER_BOOKING)) ||
      (maxPaise !== undefined &&
        (maxPaise === null || maxPaise > MAX_TICKET_PRICE_PAISE_PER_BOOKING))
    ) {
      setValidationError('Price filter must be between ₹0 and ₹1,00,000.00')
      return
    }
    if (
      minPaise !== undefined &&
      minPaise !== null &&
      maxPaise !== undefined &&
      maxPaise !== null &&
      minPaise > maxPaise
    ) {
      setValidationError('Min price cannot exceed max price')
      return
    }

    const filters: EventSearchFilters = {}
    if (name.trim()) filters.name = name.trim()
    if (venue.trim()) filters.venue = venue.trim()
    if (category) filters.category = category
    if (startDate) filters.startDate = `${startDate}T00:00:00+05:30`
    if (endDate) filters.endDate = `${endDate}T23:59:59.999+05:30`
    if (minPaise !== undefined) filters.minPrice = minPaise
    if (maxPaise !== undefined) filters.maxPrice = maxPaise
    if (hasCustomStatus) filters.status = statuses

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
    setStatuses([...ALL_STATUSES])
    setStatusOpen(false)
    setValidationError(null)
    onReset()
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
    >
      {validationError && (
        <ErrorAlert message={validationError} onDismiss={() => setValidationError(null)} />
      )}
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-52 flex-1">
          <label htmlFor="filter-name" className="block text-xs font-medium text-slate-700">
            Event Name
          </label>
          <input
            id="filter-name"
            type="text"
            placeholder="Search events by name..."
            value={name}
            onChange={e => setName(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-slate-500 focus:outline-none"
          />
        </div>

        <div className="flex w-full items-center justify-end gap-2 sm:w-auto">
          <button
            type="button"
            aria-expanded={isExpanded}
            onClick={() => setIsExpanded(prev => !prev)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"
          >
            <svg
              aria-hidden="true"
              className="h-4 w-4 text-slate-500"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
            </svg>
            Filters{activeAdvancedCount > 0 ? ` (${activeAdvancedCount})` : ''}
          </button>

          <button
            type="button"
            onClick={handleReset}
            disabled={isSearching}
            className="cursor-pointer rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Reset
          </button>

          <button
            type="submit"
            disabled={isSearching}
            className="cursor-pointer rounded-lg bg-slate-900 px-4 py-1.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSearching ? 'Searching...' : 'Search'}
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="space-y-4 border-t border-slate-100 pt-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label
                htmlFor="filter-venue"
                className="block text-xs font-medium text-slate-700"
              >
                Venue
              </label>
              <input
                id="filter-venue"
                type="text"
                placeholder="e.g. Ahmedabad"
                value={venue}
                onChange={e => setVenue(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-slate-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="filter-category"
                className="block text-xs font-medium text-slate-700"
              >
                Category
              </label>
              <select
                id="filter-category"
                value={category}
                onChange={e => setCategory(e.target.value)}
                className="mt-1 w-full cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-slate-500 focus:outline-none"
              >
                <option value="">All Categories</option>
                {EVENT_CATEGORIES.map(item => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <div ref={statusMenuRef} className="relative">
              <span className="block text-xs font-medium text-slate-700">Status</span>
              <button
                type="button"
                aria-expanded={statusOpen}
                onClick={() => setStatusOpen(prev => !prev)}
                className="mt-1 flex w-full cursor-pointer items-center justify-between rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-left text-sm text-slate-800 transition-colors hover:bg-slate-50"
              >
                <span className="truncate">{statusButtonLabel}</span>
                <svg
                  aria-hidden="true"
                  className="ml-2 h-4 w-4 shrink-0 text-slate-500"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>

              {statusOpen && (
                <fieldset className="absolute z-20 mt-1 w-full rounded-lg border border-slate-200 bg-white p-2 shadow-lg">
                  <legend className="sr-only">Status</legend>
                  <div className="space-y-1">
                    {ALL_STATUSES.map(status => (
                      <label
                        key={status}
                        className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm text-slate-700 hover:bg-slate-100"
                      >
                        <input
                          type="checkbox"
                          checked={statuses.includes(status)}
                          onChange={() => toggleStatus(status)}
                          className="cursor-pointer rounded border-slate-300"
                        />
                        {status}
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}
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
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-slate-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="filter-end-date"
                className="block text-xs font-medium text-slate-700"
              >
                To Date
              </label>
              <input
                id="filter-end-date"
                type="date"
                value={endDate}
                onChange={e => setEndDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-slate-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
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
                  step="0.01"
                  value={minPriceRupees}
                  onChange={e => setMinPriceRupees(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-slate-500 focus:outline-none"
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
                  step="0.01"
                  value={maxPriceRupees}
                  onChange={e => setMaxPriceRupees(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-slate-500 focus:outline-none"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </form>
  )
}
