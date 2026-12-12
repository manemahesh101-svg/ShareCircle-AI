export function CardSkeletonGrid({ count = 6, columnsClass = 'sm:grid-cols-2 lg:grid-cols-3' }) {
  return (
    <div className={`grid gap-6 ${columnsClass}`} aria-hidden="true">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs animate-pulse"
        >
          <div className="aspect-[16/10] w-full bg-slate-200/80" />
          <div className="p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="h-5 w-2/3 rounded-lg bg-slate-200" />
              <div className="h-5 w-16 rounded-full bg-slate-200" />
            </div>
            <div className="space-y-2">
              <div className="h-3.5 w-full rounded bg-slate-100" />
              <div className="h-3.5 w-4/5 rounded bg-slate-100" />
            </div>
            <div className="flex items-center justify-between border-t border-slate-100 pt-3.5">
              <div className="h-4 w-28 rounded bg-slate-100" />
              <div className="h-9 w-24 rounded-xl bg-slate-200" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function ListSkeleton({ count = 4 }) {
  return (
    <div className="space-y-4" aria-hidden="true">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between animate-pulse"
        >
          <div className="flex gap-4 items-center flex-1">
            <div className="hidden sm:block h-20 w-24 shrink-0 rounded-xl bg-slate-200" />
            <div className="space-y-2.5 flex-1 max-w-md">
              <div className="h-5 w-2/3 rounded bg-slate-200" />
              <div className="h-3.5 w-full rounded bg-slate-100" />
              <div className="h-3.5 w-1/2 rounded bg-slate-100" />
            </div>
          </div>
          <div className="flex gap-2">
            <div className="h-10 w-24 rounded-xl bg-slate-200" />
            <div className="h-10 w-24 rounded-xl bg-slate-200" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default CardSkeletonGrid;
