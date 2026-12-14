import { Skeleton } from "@/components/ui/skeleton"

export type PageSkeletonVariant = "dashboard" | "table" | "overview"

export function detectSkeletonVariant(pathname: string): PageSkeletonVariant {
  const path = pathname.toLowerCase()
  if (path.includes("dasboardmanagement/tasks")) {
    return "table"
  }
  if (path.includes("dasboardmanagement") || path.includes("dashboard-management")) {
    return "dashboard"
  }
  if (path === "/dashboard" || path === "/accounting" || path === "/master") {
    return "overview"
  }
  return "table"
}

export function TopLoadingBar({ label = "Memuat data..." }: { label?: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-busy="true"
      className="no-print relative h-[3px] w-full overflow-hidden bg-[#dce5ef] dark:bg-[#193454]"
    >
      <div className="kita-loading-bar-track absolute inset-y-0 left-0 w-2/5 rounded-full bg-gradient-to-r from-[#092f60] via-[#159c9b] to-[#f5b313]" />
    </div>
  )
}

export function DashboardChartsSkeleton({ label = "Memuat grafik dan data laporan..." }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className="space-y-6">
      <span className="sr-only">{label}</span>

      {/* Band 1: Asymmetric 5 + 7 (Gauge + Pillar BarChart) */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="rounded-xl border border-border/80 bg-card p-5 lg:col-span-5">
          <Skeleton className="h-4 w-56" />
          <Skeleton className="mt-2 h-3 w-44" />
          <div className="mt-5 grid items-center gap-4 sm:grid-cols-2">
            <div className="flex items-center justify-center">
              <Skeleton className="size-[172px] rounded-full" />
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-1">
              <Skeleton className="h-11 w-full rounded-xl" />
              <Skeleton className="h-11 w-full rounded-xl" />
              <Skeleton className="h-11 w-full rounded-xl" />
              <Skeleton className="h-11 w-full rounded-xl" />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-border/80 bg-card p-5 lg:col-span-7">
          <Skeleton className="h-4 w-64" />
          <Skeleton className="mt-2 h-3 w-80 max-w-full" />
          <div className="mt-6 flex h-[200px] items-end justify-around gap-6 px-4 pb-2">
            {[75, 45, 25].map((h, i) => (
              <div key={i} className="flex flex-1 items-end justify-center gap-2">
                <Skeleton className="w-8 rounded-t-md" style={{ height: `${h}%` }} />
                <Skeleton className="w-8 rounded-t-md" style={{ height: `${Math.max(18, h - 18)}%` }} />
                <Skeleton className="w-8 rounded-t-md" style={{ height: `${Math.max(12, h - 32)}%` }} />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Band 2: Asymmetric 7 + 5 (Workload per Person + Donut & Roster) */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="rounded-xl border border-border/80 bg-card p-5 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-4 w-64" />
            <Skeleton className="h-6 w-36 rounded-full" />
          </div>
          <Skeleton className="mt-2 h-3 w-72 max-w-full" />
          <div className="mt-6 space-y-4">
            {[92, 68, 46, 38, 12].map((w, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="h-3.5 w-16 shrink-0" />
                <Skeleton className="h-6 rounded-r-md" style={{ width: `${w}%` }} />
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-border/80 bg-card p-5 lg:col-span-5">
          <Skeleton className="h-4 w-44" />
          <Skeleton className="mt-2 h-3 w-64 max-w-full" />
          <div className="my-4 flex justify-center">
            <Skeleton className="size-[124px] rounded-full" />
          </div>
          <div className="space-y-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full rounded-xl" />
            ))}
          </div>
        </div>
      </div>

      {/* Band 3: 5 + 4 + 3 Deep Analytics */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="rounded-xl border border-border/80 bg-card p-5 lg:col-span-5">
          <Skeleton className="h-4 w-60" />
          <Skeleton className="mt-2 h-3 w-48" />
          <Skeleton className="mt-5 h-[200px] w-full rounded-lg" />
        </div>
        <div className="rounded-xl border border-border/80 bg-card p-5 lg:col-span-4">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="mt-2 h-3 w-40" />
          <div className="mt-5 space-y-3">
            {[85, 65, 50, 75, 95, 45].map((w, i) => (
              <Skeleton key={i} className="h-4 rounded-r" style={{ width: `${w}%` }} />
            ))}
          </div>
        </div>
        <div className="rounded-xl border border-border/80 bg-card p-5 lg:col-span-3">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="mt-2 h-3 w-36" />
          <div className="mt-5 flex h-[195px] items-end justify-around gap-3 px-2">
            {[35, 90, 65, 25].map((h, i) => (
              <Skeleton key={i} className="w-8 rounded-t" style={{ height: `${h}%` }} />
            ))}
          </div>
        </div>
      </div>

      {/* Band 4: 3-Pillar Scorecard Skeleton */}
      <div className="grid gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="rounded-xl border border-border/80 bg-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-5 w-16 rounded-full" />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Skeleton className="h-14 rounded-lg" />
              <Skeleton className="h-14 rounded-lg" />
              <Skeleton className="h-14 rounded-lg" />
            </div>
            <Skeleton className="h-2.5 w-full rounded-full" />
            <Skeleton className="h-10 w-full rounded-lg" />
          </div>
        ))}
      </div>
    </div>
  )
}

export function PageSkeleton({
  variant = "table",
  label = "Memuat halaman...",
}: {
  variant?: PageSkeletonVariant
  label?: string
}) {
  if (variant === "dashboard") {
    return (
      <div className="space-y-6 pb-8">
        <div className="rounded-2xl border border-border/80 bg-card p-5 space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-2">
              <Skeleton className="h-3.5 w-48" />
              <Skeleton className="h-7 w-80 max-w-full" />
            </div>
            <div className="flex flex-wrap gap-2">
              <Skeleton className="h-11 w-28 rounded-lg" />
              <Skeleton className="h-11 w-28 rounded-lg" />
              <Skeleton className="h-11 w-32 rounded-lg" />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-3.5">
            <div className="flex flex-wrap gap-2">
              <Skeleton className="h-10 w-24 rounded-lg" />
              <Skeleton className="h-10 w-24 rounded-lg" />
              <Skeleton className="h-10 w-24 rounded-lg" />
              <Skeleton className="h-10 w-28 rounded-lg" />
            </div>
            <Skeleton className="h-10 w-60 rounded-lg" />
          </div>
        </div>
        <DashboardChartsSkeleton label={label} />
      </div>
    )
  }

  if (variant === "overview") {
    return (
      <div role="status" aria-live="polite" aria-busy="true" className="space-y-6">
        <span className="sr-only">{label}</span>
        <div className="rounded-2xl border border-border/80 bg-card p-6 space-y-2.5">
          <Skeleton className="h-3.5 w-44" />
          <Skeleton className="h-7 w-72 max-w-full" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="rounded-xl border border-border/80 bg-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="size-8 rounded-lg" />
              </div>
              <Skeleton className="h-7 w-20" />
            </div>
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="rounded-xl border border-border/80 bg-card p-5 space-y-4 lg:col-span-2">
            <Skeleton className="h-5 w-48" />
            <div className="grid gap-3 sm:grid-cols-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-20 w-full rounded-xl" />
              ))}
            </div>
          </div>
          <div className="rounded-xl border border-border/80 bg-card p-5 space-y-3">
            <Skeleton className="h-5 w-36" />
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="space-y-1.5 border-b border-border/60 pb-2.5 last:border-0">
                <Skeleton className="h-3.5 w-4/5" />
                <Skeleton className="h-3 w-2/5" />
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div role="status" aria-live="polite" aria-busy="true" className="space-y-5">
      <span className="sr-only">{label}</span>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-6 w-56" />
          <Skeleton className="h-3.5 w-80 max-w-full" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-10 w-28 rounded-lg" />
          <Skeleton className="h-10 w-32 rounded-lg" />
        </div>
      </div>

      <div className="rounded-xl border border-border/80 bg-card p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Skeleton className="h-10 w-full sm:w-72 rounded-lg" />
          <div className="flex gap-2">
            <Skeleton className="h-10 w-32 rounded-lg" />
            <Skeleton className="h-10 w-32 rounded-lg" />
          </div>
        </div>

        <div className="space-y-3 pt-2">
          <div className="grid grid-cols-5 gap-3 border-b border-border pb-2.5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-3.5 w-3/4" />
            ))}
          </div>
          {Array.from({ length: 7 }).map((_, rowIdx) => (
            <div key={rowIdx} className="grid grid-cols-5 items-center gap-3 py-1.5">
              <Skeleton className="h-4 w-4/5" />
              <Skeleton className="h-4 w-3/5" />
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-5 w-16 rounded-full" />
              <Skeleton className="ml-auto h-7 w-20 rounded-md" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
