import type { EventSearchFilters } from '../api/events.ts'

export interface EventFiltersProps {
  onSearch: (filters: EventSearchFilters) => void
  onReset: () => void
  isSearching?: boolean
}

export function EventFilters(_props: EventFiltersProps) {
  void _props
  return null
}
