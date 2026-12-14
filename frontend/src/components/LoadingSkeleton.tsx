export interface LoadingSkeletonProps {
  label: string
  count?: number
  layout?: 'grid-3' | 'grid-2' | 'stack'
}

const layoutClasses: Record<NonNullable<LoadingSkeletonProps['layout']>, string> = {
  'grid-3': 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3',
  'grid-2': 'grid gap-4 md:grid-cols-2',
  stack: 'space-y-4',
}

export function LoadingSkeleton({
  label,
  count = 3,
  layout = 'grid-3',
}: LoadingSkeletonProps) {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className={layoutClasses[layout]}>
        {Array.from({ length: count }, (_, idx) => (
          <div
            key={idx}
            className="animate-pulse space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-2">
                <div className="h-3 w-24 rounded bg-slate-200" />
                <div className="h-4 w-44 rounded bg-slate-200" />
              </div>
              <div className="h-5 w-16 rounded-full bg-slate-200" />
            </div>
            <div className="space-y-2 pt-2">
              <div className="h-3 w-3/4 rounded bg-slate-100" />
              <div className="h-3 w-2/3 rounded bg-slate-100" />
              <div className="h-3 w-1/2 rounded bg-slate-100" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
