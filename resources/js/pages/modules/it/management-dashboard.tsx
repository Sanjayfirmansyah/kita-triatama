import * as React from "react"
import { router } from "@inertiajs/react"
import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  ChevronRightIcon,
  Clock3Icon,
  DownloadIcon,
  ExternalLinkIcon,
  FilterXIcon,
  ListChecksIcon,
  Maximize2Icon,
  MessageSquarePlusIcon,
  Minimize2Icon,
  PencilLineIcon,
  PrinterIcon,
  RefreshCwIcon,
  SearchIcon,
  SlidersHorizontalIcon,
  UsersIcon,
} from "lucide-react"
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  LabelList,
  Legend,
  Line,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

import {
  DashboardChartsSkeleton,
  TopLoadingBar,
} from "@/components/layout/page-skeleton"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { AppLayout } from "@/layouts/app-layout"

interface AttainmentMetrics {
  total: number
  targetCount: number
  complete: number
  inProgress: number
  toDo: number
  urgentOpen: number
  highOpen: number
  overdue: number
  targetPct: number
  realisasiPct: number
  inProgressPct: number
  weightedPct: number
  attainmentVsTargetPct: number
  weightedVsTargetPct: number
  gapCount: number
}

interface PillarMetric extends AttainmentMetrics {
  pillar: string
  shortLabel: string
}

interface ListMetric extends AttainmentMetrics {
  pillar: string
  list_id: string
  list_name: string
}

interface MemberLoad {
  name: string
  shortName: string
  division: string
  roleLabel: string
  total: number
  complete: number
  inProgress: number
  toDo: number
  urgentHigh: number
  overdue: number
  loadPct: number
  donePct: number
  weightedPct: number
  clickupDirect: number
}

interface PriorityBucket {
  priority: string
  label: string
  total: number
  complete: number
  inProgress: number
  toDo: number
}

interface CurvePoint {
  week: string
  weekCode: string
  targetCum: number
  targetPct: number
  realisasiCum: number | null
  realisasiPct: number | null
  progresPct: number | null
  isCurrentWeek: boolean
}

interface TaskRow {
  id: string
  code: string
  title: string
  description: string | null
  pillar: string
  listId: string | null
  listName: string
  isSubtask: boolean
  status: string
  priority: string
  assignees: string[]
  primaryAssignee: string
  assigneeSource: string
  startDate: string | null
  dueDate: string | null
  isOverdue: boolean
  isDueThisWeek: boolean
  isInHorizonTarget: boolean
  blockerNote: string | null
  solutionNote: string | null
  url: string | null
}

interface DetailModalSpec {
  title: string
  subtitle: string
  source: "filtered" | "all"
  pillar?: string
  assignee?: string
  listId?: string
  priority?: string
  onlyHorizonTarget?: boolean
  onlyStatus?: "complete" | "in progress" | "to do" | "open" | "active_or_done"
  onlyTaskId?: string
  initialTab?: "all" | "done" | "pending" | "blocked"
}

interface ManagementDashboardProps {
  filters: {
    horizon: "week" | "month" | "quarter"
    horizonLabel: string
    pillar: string
    assignee: string
    reportDate: string
    weekRange: string
  }
  summary: AttainmentMetrics
  pillarComparison: PillarMetric[]
  listProgress: ListMetric[]
  memberLoads: MemberLoad[]
  priorityMatrix: PriorityBucket[]
  timelineCurve: CurvePoint[]
  tasks: TaskRow[]
  allTasks: TaskRow[]
  syncMeta: {
    lastSyncedAt: string
    source: string
    totalTasks: number
    hasApiToken: boolean
    clickupAssignedCount: number
    mappedFallbackCount: number
    unscheduledCount: number
  }
}

const BRAND = {
  navy: "#092f60",
  blue: "#07539a",
  teal: "#159c9b",
  gold: "#f5b313",
  slate: "#94a3b8",
  crimson: "#d9383a",
}

const MEMBER_COLORS = ["#092f60", "#07539a", "#159c9b", "#f5b313", "#64748b"]

const HORIZON_OPTIONS: Array<{ value: "week" | "month" | "quarter"; label: string }> = [
  { value: "week", label: "Minggu Ini" },
  { value: "month", label: "Bulan Ini" },
  { value: "quarter", label: "Q1 2027" },
]

const PILLAR_OPTIONS = [
  { value: "ALL", label: "Semua Tim" },
  { value: "IT SOFTWARE", label: "IT Software" },
  { value: "IT HARDWARE", label: "IT Hardware" },
  { value: "DIGITAL MARKETING", label: "Digital Marketing" },
]

function shortDivision(div: string): string {
  if (div === "IT SOFTWARE") return "IT SW"
  if (div === "IT HARDWARE") return "IT HW"
  if (div === "DIGITAL MARKETING") return "Digimar"
  return div
}

function formatPriorityLabel(p: string): string {
  if (p === "urgent") return "Urgent"
  if (p === "high") return "High"
  if (p === "normal") return "Normal"
  return "Low"
}

function formatStatusLabel(s: string): string {
  if (s === "complete") return "Selesai"
  if (s === "in progress") return "Berjalan"
  return "To Do"
}

function statusBadgeClass(status: string): string {
  if (status === "complete") {
    return "border-[#159c9b]/40 bg-[#159c9b]/12 text-[#0f766e] dark:border-[#2ec4c2]/40 dark:bg-[#2ec4c2]/20 dark:text-[#5eead4]"
  }
  if (status === "in progress") {
    return "border-[#f5b313]/50 bg-[#f5b313]/15 text-[#925e00] dark:border-[#f5b313]/40 dark:bg-[#f5b313]/20 dark:text-[#fcd34d]"
  }
  return "border-border bg-muted text-[#475d75] dark:text-[#cbd5e1]"
}

function priorityBadgeClass(priority: string): string {
  if (priority === "urgent") {
    return "border-[#d9383a]/40 bg-[#d9383a]/12 text-[#b91c1c] dark:border-[#e55353]/40 dark:bg-[#e55353]/20 dark:text-[#fca5a5]"
  }
  if (priority === "high") {
    return "border-[#f5b313]/50 bg-[#f5b313]/15 text-[#925e00] dark:border-[#f5b313]/40 dark:bg-[#f5b313]/20 dark:text-[#fcd34d]"
  }
  if (priority === "normal") {
    return "border-[#07539a]/35 bg-[#07539a]/10 text-[#07539a] dark:border-[#3894e0]/40 dark:bg-[#3894e0]/20 dark:text-[#93c5fd]"
  }
  return "border-border bg-muted text-[#475d75] dark:text-[#9fb3c8]"
}

export default function ManagementDashboardPage({
  filters,
  summary,
  pillarComparison,
  listProgress,
  memberLoads,
  priorityMatrix,
  timelineCurve,
  tasks,
  allTasks,
  syncMeta,
}: ManagementDashboardProps) {
  const [navigating, setNavigating] = React.useState(false)
  const [pendingHorizon, setPendingHorizon] = React.useState<string | null>(null)
  const [pendingPillar, setPendingPillar] = React.useState<string | null>(null)
  const navTimerRef = React.useRef<number | null>(null)
  const [syncOpen, setSyncOpen] = React.useState(false)
  const [syncMode, setSyncMode] = React.useState<"api" | "snapshot">("api")
  const [apiToken, setApiToken] = React.useState("")
  const [saveToken, setSaveToken] = React.useState(true)
  const [syncBusy, setSyncBusy] = React.useState(false)

  const [searchQuery, setSearchQuery] = React.useState("")
  const [statusFilter, setStatusFilter] = React.useState<string>("ALL")
  const [priorityFilter, setPriorityFilter] = React.useState<string>("ALL")

  // Opens /dasboardManagement/tasks in the system Workspace Tab bar (full-width table view)
  const openDetailModal = React.useCallback(
    (spec: DetailModalSpec) => {
      const params: Record<string, string> = {
        horizon: filters.horizon,
        title: spec.title,
      }
      const pillar = spec.pillar ?? (spec.source === "filtered" && filters.pillar !== "ALL" ? filters.pillar : undefined)
      const assignee = spec.assignee ?? (spec.source === "filtered" && filters.assignee !== "ALL" ? filters.assignee : undefined)
      if (pillar) params.pillar = pillar
      if (assignee) params.assignee = assignee
      if (spec.listId) params.list_id = spec.listId
      if (spec.priority) params.priority = spec.priority
      if (spec.onlyHorizonTarget) params.target = "1"
      if (spec.onlyStatus) params.status = spec.onlyStatus

      router.get("/dasboardManagement/tasks", params)
    },
    [filters.assignee, filters.horizon, filters.pillar]
  )

  const [editingTask, setEditingTask] = React.useState<TaskRow | null>(null)
  const [draftBlocker, setDraftBlocker] = React.useState("")
  const [draftSolution, setDraftSolution] = React.useState("")
  const [savingNote, setSavingNote] = React.useState(false)
  const [expandedChart, setExpandedChart] = React.useState<
    "curve" | "modules" | "priority" | null
  >(null)

  React.useEffect(() => {
    if (!expandedChart) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setExpandedChart(null)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [expandedChart])

  const startEditNotes = (task: TaskRow) => {
    setEditingTask(task)
    setDraftBlocker(task.blockerNote ?? "")
    setDraftSolution(task.solutionNote ?? "")
  }

  const handleSaveNotes = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingTask) return
    setSavingNote(true)
    router.patch(
      `/dasboardManagement/tasks/${encodeURIComponent(editingTask.id)}/notes`,
      {
        blocker_note: draftBlocker,
        solution_note: draftSolution,
      },
      {
        preserveScroll: true,
        preserveState: true,
        onFinish: () => {
          setSavingNote(false)
          setEditingTask(null)
        },
      }
    )
  }

  React.useEffect(() => {
    return () => {
      if (navTimerRef.current !== null) {
        window.clearTimeout(navTimerRef.current)
      }
    }
  }, [])

  const applyFilter = React.useCallback(
    (next: Partial<{ horizon: string; pillar: string; assignee: string }>) => {
      const params = {
        horizon: next.horizon ?? filters.horizon,
        pillar: next.pillar ?? filters.pillar,
        assignee: next.assignee ?? filters.assignee,
      }
      if (navTimerRef.current !== null) {
        window.clearTimeout(navTimerRef.current)
      }
      const startedAt = Date.now()
      setPendingHorizon(params.horizon)
      setPendingPillar(params.pillar)
      setNavigating(true)
      router.get("/dasboardManagement", params, {
        preserveScroll: true,
        preserveState: true,
        onFinish: () => {
          const elapsed = Date.now() - startedAt
          const waitMs = Math.max(0, 180 - elapsed)
          navTimerRef.current = window.setTimeout(() => {
            setNavigating(false)
            setPendingHorizon(null)
            setPendingPillar(null)
          }, waitMs)
        },
      })
    },
    [filters.assignee, filters.horizon, filters.pillar]
  )

  const activeHorizon = pendingHorizon ?? filters.horizon
  const activePillar = pendingPillar ?? filters.pillar

  const handleSyncSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setSyncBusy(true)
    router.post(
      "/dasboardManagement/sync",
      {
        mode: syncMode,
        api_token: syncMode === "api" && apiToken.trim() ? apiToken.trim() : null,
        save_token: syncMode === "api" ? saveToken : false,
      },
      {
        preserveScroll: true,
        onFinish: () => {
          setSyncBusy(false)
          setSyncOpen(false)
          setApiToken("")
        },
      }
    )
  }

  const exportUrl = React.useMemo(() => {
    const qs = new URLSearchParams({
      horizon: filters.horizon,
      pillar: filters.pillar,
      assignee: filters.assignee,
    })
    return `/dasboardManagement/export?${qs.toString()}`
  }, [filters.assignee, filters.horizon, filters.pillar])

  const filteredTableTasks = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return tasks.filter((t) => {
      if (statusFilter !== "ALL" && t.status !== statusFilter) return false
      if (priorityFilter !== "ALL" && t.priority !== priorityFilter) return false
      if (q) {
        const hay = `${t.code} ${t.title} ${t.listName} ${t.assignees.join(" ")} ${t.blockerNote ?? ""} ${t.solutionNote ?? ""}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [priorityFilter, searchQuery, statusFilter, tasks])

  const hasActiveCrossFilter = filters.pillar !== "ALL" || filters.assignee !== "ALL"

  const heroGaugeData = React.useMemo(() => {
    const done = summary.complete
    const wip = summary.inProgress
    const remaining = Math.max(0, summary.targetCount - done - wip)
    if (done === 0 && wip === 0 && remaining === 0) {
      return [{ name: "Belum Ada Target", value: 1, color: "#cbd5e1" }]
    }
    return [
      { name: "Selesai", value: done, color: BRAND.teal },
      { name: "Sedang Berjalan", value: wip, color: BRAND.gold },
      { name: "Belum Mulai (Target)", value: remaining, color: "#cbd5e1" },
    ].filter((d) => d.value > 0)
  }, [summary.complete, summary.inProgress, summary.targetCount])

  const workloadPieData = React.useMemo(
    () =>
      memberLoads
        .filter((m) => m.total > 0)
        .map((m, idx) => ({
          name: m.shortName,
          fullName: m.name,
          value: m.total,
          loadPct: m.loadPct,
          division: shortDivision(m.division),
          color: MEMBER_COLORS[idx % MEMBER_COLORS.length],
        })),
    [memberLoads]
  )

  const currentWeekMarker = React.useMemo(
    () => timelineCurve.find((p) => p.isCurrentWeek)?.week,
    [timelineCurve]
  )

  const memberChartData = React.useMemo(
    () =>
      memberLoads.map((m) => ({
        ...m,
        endLabel: `${m.total} (${m.loadPct}%)`,
      })),
    [memberLoads]
  )

  const listChartData = React.useMemo(
    () =>
      listProgress.map((l) => {
        const clean = l.list_name
          .replace("IT HARDWARE ", "HW ")
          .replace("Modul ", "")
        return {
          ...l,
          shortList: clean.length > 22 ? `${clean.slice(0, 21)}…` : clean,
          fullList: l.list_name,
        }
      }),
    [listProgress]
  )

  return (
    <AppLayout title="Laporan Mingguan Management">
      <div className="space-y-6 pb-8">
        {/* Top Executive Command Strip */}
        <section
          aria-label="Kontrol Laporan Mingguan"
          className="rounded-2xl border border-[#cfe0f2] bg-gradient-to-br from-[#e7f2ff] via-[#f2f8ff] to-white p-4 sm:p-5 dark:border-[#29435f] dark:from-[#0f2947] dark:via-[#142b46] dark:to-[#10243b]"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#07539a] dark:text-[#7dd3fc]">
                <span aria-hidden="true" className="h-[3px] w-6 rounded-full bg-[#f5b313]" />
                <span>Triatama Group</span>
                <span aria-hidden="true">&middot;</span>
                <span>{filters.horizonLabel}</span>
              </div>
              <h1 className="text-xl font-bold tracking-tight text-[#092f60] sm:text-2xl dark:text-[#edf5ff]">
                Dashboard Target vs Realisasi IT &amp; Digital Marketing
              </h1>
            </div>

            <div className="no-print flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSyncOpen(true)}
                className="min-h-[44px] gap-2 border-[#092f60]/25 bg-white text-[#092f60] hover:bg-[#e7f0fa] dark:border-[#36516f] dark:bg-[#142b46] dark:text-[#edf5ff] dark:hover:bg-[#1a3859]"
              >
                <RefreshCwIcon className="size-4" aria-hidden="true" />
                <span>Sync ClickUp</span>
              </Button>
              <a
                href={exportUrl}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#092f60]/25 bg-white px-3.5 text-sm font-medium text-[#092f60] transition-colors hover:bg-[#e7f0fa] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4386c4] dark:border-[#36516f] dark:bg-[#142b46] dark:text-[#edf5ff] dark:hover:bg-[#1a3859]"
              >
                <DownloadIcon className="size-4" aria-hidden="true" />
                <span>Export CSV</span>
              </a>
              <Button
                type="button"
                onClick={() => window.print()}
                className="min-h-[44px] gap-2 bg-[#092f60] text-white hover:bg-[#07539a] dark:bg-[#1773b8] dark:hover:bg-[#3894e0]"
              >
                <PrinterIcon className="size-4" aria-hidden="true" />
                <span>Cetak Laporan</span>
              </Button>
            </div>
          </div>

          {/* Interactive Filter Controls */}
          <div className="no-print mt-4 flex flex-col gap-3 border-t border-[#cfe0f2]/80 pt-3.5 md:flex-row md:items-center md:justify-between dark:border-[#29435f]">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter Tim">
              {PILLAR_OPTIONS.map((opt) => {
                const active = activePillar === opt.value
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    disabled={navigating}
                    onClick={() => applyFilter({ pillar: opt.value })}
                    className={`min-h-[40px] rounded-lg px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4386c4] disabled:opacity-70 ${
                      active
                        ? "bg-[#092f60] text-white dark:bg-[#1773b8]"
                        : "bg-white/90 text-[#092f60] ring-1 ring-[#cfe0f2] hover:bg-[#e7f0fa] dark:bg-[#10243b] dark:text-[#dce8f6] dark:ring-[#29435f] dark:hover:bg-[#17314e]"
                    }`}
                  >
                    {opt.label}
                  </button>
                )
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                className="inline-flex rounded-lg bg-white/90 p-1 ring-1 ring-[#cfe0f2] dark:bg-[#10243b] dark:ring-[#29435f]"
                role="group"
                aria-label="Filter Periode Target"
              >
                {HORIZON_OPTIONS.map((h) => {
                  const active = activeHorizon === h.value
                  return (
                    <button
                      key={h.value}
                      type="button"
                      aria-pressed={active}
                      disabled={navigating}
                      onClick={() => applyFilter({ horizon: h.value })}
                      className={`min-h-[36px] rounded-md px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4386c4] disabled:opacity-70 ${
                        active
                          ? "bg-[#159c9b] text-white"
                          : "text-[#475d75] hover:text-[#092f60] dark:text-[#9fb3c8] dark:hover:text-white"
                      }`}
                    >
                      {h.label}
                    </button>
                  )
                })}
              </div>

              {hasActiveCrossFilter && (
                <button
                  type="button"
                  disabled={navigating}
                  onClick={() => applyFilter({ pillar: "ALL", assignee: "ALL" })}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#d9383a]/40 bg-[#d9383a]/10 px-3 text-xs font-semibold text-[#b91c1c] hover:bg-[#d9383a]/15 disabled:opacity-70 dark:text-[#fca5a5]"
                >
                  <FilterXIcon className="size-3.5" aria-hidden="true" />
                  <span>
                    Reset{filters.assignee !== "ALL" ? `: ${filters.assignee}` : ""}
                  </span>
                </button>
              )}
            </div>
          </div>

          {navigating && (
            <div className="mt-3 overflow-hidden rounded-full">
              <TopLoadingBar label="Memuat data periode terpilih..." />
            </div>
          )}
        </section>

        {navigating ? (
          <DashboardChartsSkeleton label="Memuat grafik periode terpilih..." />
        ) : (
        <>
        {/* BAND 1 (Asymmetric 5 + 7): Overall Attainment Gauge + Target vs Realisasi per Pilar */}
        <section className="grid gap-5 lg:grid-cols-12" aria-label="Perbandingan Target dan Realisasi">
          <Card className="print-break-avoid border-border/90 lg:col-span-5">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-bold text-[#092f60] dark:text-[#edf5ff]">
                Seberapa Jauh Realisasi vs Target Periode Ini?
              </CardTitle>
              <CardDescription className="text-xs text-[#475d75] dark:text-[#9fb3c8]">
                Klik kartu angka di kanan untuk lihat daftar task, kendala, dan solusi
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-1">
              <div className="grid items-center gap-4 sm:grid-cols-2">
                <div className="relative h-[210px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={heroGaugeData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={62}
                        outerRadius={86}
                        paddingAngle={2}
                        stroke="none"
                      >
                        {heroGaugeData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(val: unknown, name: unknown) => [`${val} task`, String(name)]}
                        contentStyle={{
                          borderRadius: 10,
                          border: "1px solid var(--border)",
                          backgroundColor: "var(--card)",
                          color: "var(--foreground)",
                          fontSize: 12,
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-3xl font-extrabold tracking-tight text-[#092f60] tabular-nums dark:text-[#edf5ff]">
                      {summary.attainmentVsTargetPct}%
                    </span>
                    <span className="text-[11px] font-semibold text-[#475d75] dark:text-[#9fb3c8]">
                      Selesai / Target
                    </span>
                    <span className="mt-0.5 text-[11px] font-bold text-[#0f766e] dark:text-[#5eead4]">
                      {summary.weightedVsTargetPct}% dgn WIP
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-1">
                  <button
                    type="button"
                    onClick={() =>
                      openDetailModal({
                        title: `Target Periode (${summary.targetCount} Task)`,
                        subtitle: `${filters.horizonLabel} · Rincian task yang masuk target beserta status selesai/belum`,
                        source: "filtered",
                        onlyHorizonTarget: true,
                        initialTab: "all",
                      })
                    }
                    className="flex min-h-[44px] items-center justify-between rounded-xl border border-[#092f60]/25 bg-[#f3f7fc] px-3 py-2 text-left transition-colors hover:border-[#092f60] hover:bg-[#e7f0fa] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4386c4] dark:border-[#36516f] dark:bg-[#10243b] dark:hover:bg-[#17314e]"
                  >
                    <div className="flex items-center gap-2">
                      <ListChecksIcon className="size-4 text-[#092f60] dark:text-[#7dd3fc]" aria-hidden="true" />
                      <span className="text-xs font-semibold text-[#092f60] dark:text-[#edf5ff]">Target Periode</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="text-base font-extrabold text-[#092f60] tabular-nums dark:text-[#edf5ff]">
                        {summary.targetCount}
                      </span>
                      <ChevronRightIcon className="size-3.5 text-[#475d75]" aria-hidden="true" />
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      openDetailModal({
                        title: `Task Selesai (${summary.complete} Task)`,
                        subtitle: `${filters.horizonLabel} · Daftar pekerjaan yang sudah tuntas`,
                        source: "filtered",
                        onlyStatus: "complete",
                        initialTab: "done",
                      })
                    }
                    className="flex min-h-[44px] items-center justify-between rounded-xl border border-[#159c9b]/35 bg-[#159c9b]/8 px-3 py-2 text-left transition-colors hover:border-[#159c9b] hover:bg-[#159c9b]/14 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4386c4]"
                  >
                    <div className="flex items-center gap-2">
                      <CheckCircle2Icon className="size-4 text-[#0f766e] dark:text-[#5eead4]" aria-hidden="true" />
                      <span className="text-xs font-semibold text-[#0f766e] dark:text-[#5eead4]">Selesai</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="text-base font-extrabold text-[#0f766e] tabular-nums dark:text-[#5eead4]">
                        {summary.complete}
                      </span>
                      <ChevronRightIcon className="size-3.5 text-[#0f766e] dark:text-[#5eead4]" aria-hidden="true" />
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      openDetailModal({
                        title: `Task Sedang Berjalan (${summary.inProgress} Task)`,
                        subtitle: `${filters.horizonLabel} · Pantau progres berjalan, kendala & tindak lanjut`,
                        source: "filtered",
                        onlyStatus: "in progress",
                        initialTab: "pending",
                      })
                    }
                    className="flex min-h-[44px] items-center justify-between rounded-xl border border-[#f5b313]/45 bg-[#f5b313]/10 px-3 py-2 text-left transition-colors hover:border-[#d99b00] hover:bg-[#f5b313]/18 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4386c4]"
                  >
                    <div className="flex items-center gap-2">
                      <Clock3Icon className="size-4 text-[#925e00] dark:text-[#fcd34d]" aria-hidden="true" />
                      <span className="text-xs font-semibold text-[#925e00] dark:text-[#fcd34d]">Berjalan</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="text-base font-extrabold text-[#925e00] tabular-nums dark:text-[#fcd34d]">
                        {summary.inProgress}
                      </span>
                      <ChevronRightIcon className="size-3.5 text-[#925e00] dark:text-[#fcd34d]" aria-hidden="true" />
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      openDetailModal({
                        title: `Task Urgent Terbuka (${summary.urgentOpen} Task)`,
                        subtitle: "Prioritas tertinggi yang belum selesai — cek kendala dan rencana penyelesaian",
                        source: "filtered",
                        priority: "urgent",
                        onlyStatus: "open",
                        initialTab: "pending",
                      })
                    }
                    className="flex min-h-[44px] items-center justify-between rounded-xl border border-[#d9383a]/35 bg-[#d9383a]/8 px-3 py-2 text-left transition-colors hover:border-[#d9383a] hover:bg-[#d9383a]/14 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4386c4]"
                  >
                    <div className="flex items-center gap-2">
                      <AlertTriangleIcon className="size-4 text-[#b91c1c] dark:text-[#fca5a5]" aria-hidden="true" />
                      <span className="text-xs font-semibold text-[#b91c1c] dark:text-[#fca5a5]">Urgent Open</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="text-base font-extrabold text-[#b91c1c] tabular-nums dark:text-[#fca5a5]">
                        {summary.urgentOpen}
                      </span>
                      <ChevronRightIcon className="size-3.5 text-[#b91c1c] dark:text-[#fca5a5]" aria-hidden="true" />
                    </div>
                  </button>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="print-break-avoid border-border/90 lg:col-span-7">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-bold text-[#092f60] dark:text-[#edf5ff]">
                Target vs Realisasi per Tim
              </CardTitle>
              <CardDescription className="text-xs text-[#475d75] dark:text-[#9fb3c8]">
                Klik batang Target, Progres, atau Selesai untuk membuka rincian task tim tersebut di tab baru
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-[235px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={pillarComparison}
                    margin={{ top: 8, right: 12, left: -8, bottom: 0 }}
                    barGap={6}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                    <XAxis
                      dataKey="shortLabel"
                      tick={{ fontSize: 12, fill: "var(--foreground)", fontWeight: 600 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      unit="%"
                      domain={[0, 100]}
                      tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(val: unknown, name: unknown) => [`${val}%`, String(name)]}
                      contentStyle={{
                        borderRadius: 10,
                        border: "1px solid var(--border)",
                        backgroundColor: "var(--card)",
                        color: "var(--foreground)",
                        fontSize: 12,
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar
                      dataKey="targetPct"
                      name="Target Jadwal (%)"
                      fill={BRAND.navy}
                      radius={[6, 6, 0, 0]}
                      maxBarSize={36}
                      onClick={(d) => {
                        const p = d?.payload as PillarMetric | undefined
                        if (p?.pillar) {
                          openDetailModal({
                            title: `Target ${p.pillar} (${p.targetCount} Task)`,
                            subtitle: `${filters.horizonLabel} · ${p.complete} selesai, ${Math.max(0, p.targetCount - p.complete)} belum selesai`,
                            source: "all",
                            pillar: p.pillar,
                            onlyHorizonTarget: p.targetCount > 0,
                            initialTab: "all",
                          })
                        }
                      }}
                      className="cursor-pointer"
                    />
                    <Bar
                      dataKey="weightedPct"
                      name="Progres dgn WIP (%)"
                      fill={BRAND.gold}
                      radius={[6, 6, 0, 0]}
                      maxBarSize={36}
                      onClick={(d) => {
                        const p = d?.payload as PillarMetric | undefined
                        if (p?.pillar) {
                          openDetailModal({
                            title: `Task Aktif & Selesai — ${p.pillar}`,
                            subtitle: `${p.complete} selesai & ${p.inProgress} berjalan dari total ${p.total} task`,
                            source: "all",
                            pillar: p.pillar,
                            onlyStatus: p.complete + p.inProgress > 0 ? "active_or_done" : undefined,
                            initialTab: "all",
                          })
                        }
                      }}
                      className="cursor-pointer"
                    />
                    <Bar
                      dataKey="realisasiPct"
                      name="Realisasi Selesai (%)"
                      fill={BRAND.teal}
                      radius={[6, 6, 0, 0]}
                      maxBarSize={36}
                      onClick={(d) => {
                        const p = d?.payload as PillarMetric | undefined
                        if (p?.pillar) {
                          openDetailModal({
                            title: `Realisasi Selesai — ${p.pillar} (${p.complete} Task)`,
                            subtitle: `Dari total ${p.total} task (${p.realisasiPct}%)`,
                            source: "all",
                            pillar: p.pillar,
                            onlyStatus: "complete",
                            initialTab: "done",
                          })
                        }
                      }}
                      className="cursor-pointer"
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* BAND 2 (Asymmetric 7 + 5): Persentase Load Pekerjaan per Orang */}
        <section className="grid gap-5 lg:grid-cols-12" aria-label="Persentase Load Pekerjaan per Orang">
          <Card className="print-break-avoid border-border/90 lg:col-span-7">
            <CardHeader className="pb-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base font-bold text-[#092f60] dark:text-[#edf5ff]">
                  Beban Kerja &amp; Status per Orang
                </CardTitle>
                <div className="flex items-center gap-3 text-xs font-medium text-[#475d75] dark:text-[#9fb3c8]">
                  <span className="inline-flex items-center gap-1.5">
                    <span aria-hidden="true" className="size-2.5 rounded-xs bg-[#159c9b]" />
                    Selesai
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span aria-hidden="true" className="size-2.5 rounded-xs bg-[#f5b313]" />
                    Berjalan
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span aria-hidden="true" className="size-2.5 rounded-xs bg-[#092f60] dark:bg-[#3894e0]" />
                    To Do
                  </span>
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-1">
              <div className="h-[245px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={memberChartData}
                    layout="vertical"
                    margin={{ top: 4, right: 72, left: 4, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--border)" />
                    <XAxis
                      type="number"
                      domain={[0, (dataMax: number) => Math.max(5, Math.ceil(dataMax * 1.12))]}
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="shortName"
                      width={68}
                      tick={{ fontSize: 12, fill: "var(--foreground)", fontWeight: 600 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(val: unknown, name: unknown) => [`${val} task`, String(name)]}
                      contentStyle={{
                        borderRadius: 10,
                        border: "1px solid var(--border)",
                        backgroundColor: "var(--card)",
                        color: "var(--foreground)",
                        fontSize: 12,
                      }}
                    />
                    <Bar
                      dataKey="complete"
                      name="Selesai"
                      stackId="load"
                      fill={BRAND.teal}
                      barSize={22}
                      onClick={(d) => {
                        const m = d?.payload as MemberLoad | undefined
                        if (m?.name) {
                          openDetailModal({
                            title: `Detail Beban Kerja: ${m.name} (${m.total} Task)`,
                            subtitle: `${m.division} · Load ${m.loadPct}% · ${m.complete} selesai, ${m.inProgress} berjalan, ${m.toDo} to do`,
                            source: "all",
                            assignee: m.name,
                            initialTab: "done",
                          })
                        }
                      }}
                      className="cursor-pointer"
                    />
                    <Bar
                      dataKey="inProgress"
                      name="Berjalan"
                      stackId="load"
                      fill={BRAND.gold}
                      barSize={22}
                      onClick={(d) => {
                        const m = d?.payload as MemberLoad | undefined
                        if (m?.name) {
                          openDetailModal({
                            title: `Detail Beban Kerja: ${m.name} (${m.total} Task)`,
                            subtitle: `${m.division} · Load ${m.loadPct}% · ${m.complete} selesai, ${m.inProgress} berjalan, ${m.toDo} to do`,
                            source: "all",
                            assignee: m.name,
                            initialTab: "pending",
                          })
                        }
                      }}
                      className="cursor-pointer"
                    />
                    <Bar
                      dataKey="toDo"
                      name="To Do"
                      stackId="load"
                      fill={BRAND.navy}
                      radius={[0, 6, 6, 0]}
                      barSize={22}
                      onClick={(d) => {
                        const m = d?.payload as MemberLoad | undefined
                        if (m?.name) {
                          openDetailModal({
                            title: `Detail Beban Kerja: ${m.name} (${m.total} Task)`,
                            subtitle: `${m.division} · Load ${m.loadPct}% · ${m.complete} selesai, ${m.inProgress} berjalan, ${m.toDo} to do`,
                            source: "all",
                            assignee: m.name,
                            initialTab: "pending",
                          })
                        }
                      }}
                      className="cursor-pointer"
                    >
                      <LabelList
                        dataKey="endLabel"
                        position="right"
                        offset={8}
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          fill: "var(--foreground)",
                        }}
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card className="print-break-avoid border-border/90 lg:col-span-5">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base font-bold text-[#092f60] dark:text-[#edf5ff]">
                <UsersIcon className="size-4 text-[#07539a] dark:text-[#7dd3fc]" aria-hidden="true" />
                <span>Proporsi Load Tim (%)</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-1">
              <div className="grid items-center gap-3 sm:grid-cols-12">
                <div className="h-[195px] w-full sm:col-span-5">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={workloadPieData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={44}
                        outerRadius={70}
                        paddingAngle={2}
                        stroke="none"
                      >
                        {workloadPieData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(val: unknown, _n: unknown, item: { payload?: { loadPct?: number; fullName?: string } }) => [
                          `${val} task (${item?.payload?.loadPct ?? 0}%)`,
                          item?.payload?.fullName ?? "",
                        ]}
                        contentStyle={{
                          borderRadius: 10,
                          border: "1px solid var(--border)",
                          backgroundColor: "var(--card)",
                          color: "var(--foreground)",
                          fontSize: 12,
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="space-y-1.5 sm:col-span-7">
                  {memberLoads.map((m, idx) => {
                    const selected = filters.assignee === m.name
                    return (
                      <div
                        key={m.name}
                        className={`flex min-h-[38px] items-center justify-between gap-2 rounded-lg border px-2.5 py-1 transition-colors ${
                          selected
                            ? "border-[#092f60] bg-[#e7f0fa] dark:border-[#3894e0] dark:bg-[#17314e]"
                            : "border-border/80 bg-background/60 hover:bg-[#eef5fc] dark:bg-[#10243b]/70 dark:hover:bg-[#17314e]"
                        }`}
                      >
                        <button
                          type="button"
                          aria-pressed={selected}
                          onClick={() =>
                            applyFilter({ assignee: selected ? "ALL" : m.name })
                          }
                          className="flex min-w-0 flex-1 items-center gap-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4386c4]"
                        >
                          <span
                            aria-hidden="true"
                            className="size-2 shrink-0 rounded-full"
                            style={{ backgroundColor: MEMBER_COLORS[idx % MEMBER_COLORS.length] }}
                          />
                          <div className="min-w-0">
                            <div className="truncate text-xs font-bold text-[#092f60] dark:text-[#edf5ff]">
                              {m.shortName}
                            </div>
                            <div className="truncate text-[10px] text-[#475d75] dark:text-[#9fb3c8]">
                              {shortDivision(m.division)} &middot; {m.total} task
                            </div>
                          </div>
                        </button>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <span className="text-xs font-extrabold text-[#092f60] tabular-nums dark:text-[#edf5ff]">
                            {m.loadPct}%
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              openDetailModal({
                                title: `Task ${m.name} (${m.total} Task)`,
                                subtitle: `${m.division} · ${m.complete} selesai, ${m.inProgress} berjalan, ${m.toDo} to do`,
                                source: "all",
                                assignee: m.name,
                                initialTab: "all",
                              })
                            }
                            aria-label={`Lihat detail task ${m.name}`}
                            className="no-print inline-flex min-h-[28px] items-center rounded-md border border-[#092f60]/25 bg-white px-2 text-[10px] font-semibold text-[#092f60] hover:bg-[#e7f0fa] dark:border-[#36516f] dark:bg-[#142b46] dark:text-[#edf5ff] dark:hover:bg-[#1a3859]"
                          >
                            Detail
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* BAND 3 (3-Chart Deep Analytics): S-Curve Timeline, Modul/List Progress, Priority Backlog */}
        <section className="grid gap-5 lg:grid-cols-12" aria-label="Analitik Progres, Modul, dan Risiko">
          {expandedChart !== null && (
            <div
              aria-hidden="true"
              onClick={() => setExpandedChart(null)}
              className="no-print fixed inset-0 z-40 bg-[#092f60]/45 backdrop-blur-[2px]"
            />
          )}

          {/* Chart 3A: Kurva Target Kumulatif vs Realisasi */}
          <Card
            className={
              expandedChart === "curve"
                ? "fixed inset-3 z-50 flex flex-col border-border bg-card shadow-2xl sm:inset-6"
                : "print-break-avoid border-border/90 lg:col-span-5"
            }
          >
            <CardHeader className="pb-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <CardTitle className="text-base font-bold text-[#092f60] dark:text-[#edf5ff]">
                    Kurva Target Kumulatif vs Realisasi (Des 2026 - Mar 2027)
                  </CardTitle>
                  <CardDescription className="text-xs text-[#475d75] dark:text-[#9fb3c8]">
                    Akumulasi % jadwal selesai dibanding realisasi aktual hingga {filters.reportDate}
                  </CardDescription>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setExpandedChart(expandedChart === "curve" ? null : "curve")
                  }
                  aria-label={
                    expandedChart === "curve"
                      ? "Perkecil grafik Kurva Target Kumulatif"
                      : "Perbesar grafik Kurva Target Kumulatif"
                  }
                  title={expandedChart === "curve" ? "Perkecil (Esc)" : "Lihat Full Chart"}
                  className="no-print inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-border/80 bg-background/80 text-[#475d75] transition-colors hover:border-[#092f60]/40 hover:bg-[#e7f0fa] hover:text-[#092f60] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4386c4] dark:text-[#9fb3c8] dark:hover:bg-[#1a3859] dark:hover:text-white"
                >
                  {expandedChart === "curve" ? (
                    <Minimize2Icon className="size-4" aria-hidden="true" />
                  ) : (
                    <Maximize2Icon className="size-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </CardHeader>
            <CardContent className={expandedChart === "curve" ? "flex min-h-0 flex-1 flex-col pt-2" : ""}>
              {timelineCurve.length === 0 ? (
                <div className="flex h-[240px] items-center justify-center rounded-xl border border-dashed border-border p-4 text-center text-xs text-[#475d75] dark:text-[#9fb3c8]">
                  Tidak ada task bertanggal pada filter aktif. Pilih filter &ldquo;Semua Tim&rdquo; untuk melihat kurva jadwal.
                </div>
              ) : (
                <div className={expandedChart === "curve" ? "min-h-[380px] w-full flex-1" : "h-[240px] w-full"}>
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      data={timelineCurve}
                      margin={{ top: 10, right: 16, left: -8, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                      <XAxis
                        dataKey="week"
                        tick={{ fontSize: expandedChart === "curve" ? 12 : 10, fill: "var(--muted-foreground)" }}
                        interval={expandedChart === "curve" ? 0 : 2}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        unit="%"
                        domain={[0, 100]}
                        tick={{ fontSize: expandedChart === "curve" ? 12 : 11, fill: "var(--muted-foreground)" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        formatter={(val: unknown, name: unknown) => [
                          val !== null ? `${val}%` : "-",
                          String(name),
                        ]}
                        contentStyle={{
                          borderRadius: 10,
                          border: "1px solid var(--border)",
                          backgroundColor: "var(--card)",
                          color: "var(--foreground)",
                          fontSize: 12,
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: expandedChart === "curve" ? 12 : 11 }} />
                      {currentWeekMarker && (
                        <ReferenceLine
                          x={currentWeekMarker}
                          stroke={BRAND.gold}
                          strokeWidth={2}
                          strokeDasharray="4 4"
                        />
                      )}
                      <Area
                        type="monotone"
                        dataKey="targetPct"
                        name="Target Kumulatif (%)"
                        fill={BRAND.navy}
                        fillOpacity={0.12}
                        stroke={BRAND.navy}
                        strokeWidth={2}
                      />
                      <Line
                        type="monotone"
                        dataKey="realisasiPct"
                        name="Realisasi Selesai (%)"
                        stroke={BRAND.teal}
                        strokeWidth={3}
                        dot={{ r: expandedChart === "curve" ? 5 : 4, fill: BRAND.teal }}
                        connectNulls={false}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Chart 3B: Volume & Status per Modul */}
          <Card
            className={
              expandedChart === "modules"
                ? "fixed inset-3 z-50 flex flex-col border-border bg-card shadow-2xl sm:inset-6"
                : "print-break-avoid border-border/90 lg:col-span-4"
            }
          >
            <CardHeader className="pb-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <CardTitle className="text-base font-bold text-[#092f60] dark:text-[#edf5ff]">
                    Volume &amp; Status per Modul
                  </CardTitle>
                  <CardDescription className="text-xs text-[#475d75] dark:text-[#9fb3c8]">
                    Semua {listProgress.length} list ClickUp aktif (klik batang untuk rincian)
                  </CardDescription>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setExpandedChart(expandedChart === "modules" ? null : "modules")
                  }
                  aria-label={
                    expandedChart === "modules"
                      ? "Perkecil grafik Volume per Modul"
                      : "Perbesar grafik Volume per Modul"
                  }
                  title={expandedChart === "modules" ? "Perkecil (Esc)" : "Lihat Full Chart"}
                  className="no-print inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-border/80 bg-background/80 text-[#475d75] transition-colors hover:border-[#092f60]/40 hover:bg-[#e7f0fa] hover:text-[#092f60] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4386c4] dark:text-[#9fb3c8] dark:hover:bg-[#1a3859] dark:hover:text-white"
                >
                  {expandedChart === "modules" ? (
                    <Minimize2Icon className="size-4" aria-hidden="true" />
                  ) : (
                    <Maximize2Icon className="size-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </CardHeader>
            <CardContent className={expandedChart === "modules" ? "flex min-h-0 flex-1 flex-col pt-2" : ""}>
              <div className={expandedChart === "modules" ? "min-h-[380px] w-full flex-1" : "h-[240px] w-full"}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={listChartData}
                    layout="vertical"
                    margin={{ top: 4, right: expandedChart === "modules" ? 40 : 14, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--border)" />
                    <XAxis
                      type="number"
                      tick={{ fontSize: expandedChart === "modules" ? 12 : 11, fill: "var(--muted-foreground)" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey={expandedChart === "modules" ? "fullList" : "shortList"}
                      width={expandedChart === "modules" ? 210 : 128}
                      tick={{ fontSize: expandedChart === "modules" ? 12 : 11, fill: "var(--foreground)" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(val: unknown, name: unknown) => [`${val} task`, String(name)]}
                      contentStyle={{
                        borderRadius: 10,
                        border: "1px solid var(--border)",
                        backgroundColor: "var(--card)",
                        color: "var(--foreground)",
                        fontSize: 12,
                      }}
                    />
                    {expandedChart === "modules" && <Legend wrapperStyle={{ fontSize: 12 }} />}
                    <Bar
                      dataKey="complete"
                      name="Selesai"
                      stackId="m"
                      fill={BRAND.teal}
                      barSize={expandedChart === "modules" ? 24 : 15}
                      onClick={(d) => {
                        const l = d?.payload as ListMetric | undefined
                        if (l?.list_id) {
                          setExpandedChart(null)
                          openDetailModal({
                            title: `Modul: ${l.list_name} (${l.total} Task)`,
                            subtitle: `${l.pillar} · ${l.complete} selesai, ${l.inProgress} berjalan, ${l.toDo} to do`,
                            source: "filtered",
                            listId: l.list_id,
                            initialTab: "done",
                          })
                        }
                      }}
                      className="cursor-pointer"
                    />
                    <Bar
                      dataKey="inProgress"
                      name="Berjalan"
                      stackId="m"
                      fill={BRAND.gold}
                      barSize={expandedChart === "modules" ? 24 : 15}
                      onClick={(d) => {
                        const l = d?.payload as ListMetric | undefined
                        if (l?.list_id) {
                          setExpandedChart(null)
                          openDetailModal({
                            title: `Modul: ${l.list_name} (${l.total} Task)`,
                            subtitle: `${l.pillar} · ${l.complete} selesai, ${l.inProgress} berjalan, ${l.toDo} to do`,
                            source: "filtered",
                            listId: l.list_id,
                            initialTab: "pending",
                          })
                        }
                      }}
                      className="cursor-pointer"
                    />
                    <Bar
                      dataKey="toDo"
                      name="To Do"
                      stackId="m"
                      fill={BRAND.blue}
                      radius={[0, 4, 4, 0]}
                      barSize={expandedChart === "modules" ? 24 : 15}
                      onClick={(d) => {
                        const l = d?.payload as ListMetric | undefined
                        if (l?.list_id) {
                          setExpandedChart(null)
                          openDetailModal({
                            title: `Modul: ${l.list_name} (${l.total} Task)`,
                            subtitle: `${l.pillar} · ${l.complete} selesai, ${l.inProgress} berjalan, ${l.toDo} to do`,
                            source: "filtered",
                            listId: l.list_id,
                            initialTab: "pending",
                          })
                        }
                      }}
                      className="cursor-pointer"
                    >
                      {expandedChart === "modules" && (
                        <LabelList
                          dataKey="total"
                          position="right"
                          offset={8}
                          style={{ fontSize: 12, fontWeight: 700, fill: "var(--foreground)" }}
                        />
                      )}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Chart 3C: Backlog per Prioritas */}
          <Card
            className={
              expandedChart === "priority"
                ? "fixed inset-3 z-50 flex flex-col border-border bg-card shadow-2xl sm:inset-6"
                : "print-break-avoid border-border/90 lg:col-span-3"
            }
          >
            <CardHeader className="pb-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <CardTitle className="text-base font-bold text-[#092f60] dark:text-[#edf5ff]">
                    Backlog per Prioritas
                  </CardTitle>
                  <CardDescription className="text-xs text-[#475d75] dark:text-[#9fb3c8]">
                    {summary.urgentOpen} urgent &amp; {summary.highOpen} high masih terbuka
                  </CardDescription>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setExpandedChart(expandedChart === "priority" ? null : "priority")
                  }
                  aria-label={
                    expandedChart === "priority"
                      ? "Perkecil grafik Backlog per Prioritas"
                      : "Perbesar grafik Backlog per Prioritas"
                  }
                  title={expandedChart === "priority" ? "Perkecil (Esc)" : "Lihat Full Chart"}
                  className="no-print inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-border/80 bg-background/80 text-[#475d75] transition-colors hover:border-[#092f60]/40 hover:bg-[#e7f0fa] hover:text-[#092f60] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4386c4] dark:text-[#9fb3c8] dark:hover:bg-[#1a3859] dark:hover:text-white"
                >
                  {expandedChart === "priority" ? (
                    <Minimize2Icon className="size-4" aria-hidden="true" />
                  ) : (
                    <Maximize2Icon className="size-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </CardHeader>
            <CardContent className={expandedChart === "priority" ? "flex min-h-0 flex-1 flex-col pt-2" : ""}>
              <div className={expandedChart === "priority" ? "min-h-[380px] w-full flex-1" : "h-[240px] w-full"}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={priorityMatrix}
                    margin={{ top: 12, right: 12, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: expandedChart === "priority" ? 13 : 11, fill: "var(--foreground)", fontWeight: 600 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: expandedChart === "priority" ? 12 : 11, fill: "var(--muted-foreground)" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(val: unknown, name: unknown) => [`${val} task`, String(name)]}
                      contentStyle={{
                        borderRadius: 10,
                        border: "1px solid var(--border)",
                        backgroundColor: "var(--card)",
                        color: "var(--foreground)",
                        fontSize: 12,
                      }}
                    />
                    {expandedChart === "priority" && <Legend wrapperStyle={{ fontSize: 12 }} />}
                    <Bar
                      dataKey="complete"
                      name="Selesai"
                      stackId="p"
                      fill={BRAND.teal}
                      maxBarSize={expandedChart === "priority" ? 64 : 32}
                      onClick={(d) => {
                        const b = d?.payload as PriorityBucket | undefined
                        if (b?.priority) {
                          setExpandedChart(null)
                          openDetailModal({
                            title: `Prioritas ${b.label} (${b.total} Task)`,
                            subtitle: `${b.complete} selesai, ${b.inProgress} berjalan, ${b.toDo} to do`,
                            source: "filtered",
                            priority: b.priority,
                            initialTab: "done",
                          })
                        }
                      }}
                      className="cursor-pointer"
                    />
                    <Bar
                      dataKey="inProgress"
                      name="Berjalan"
                      stackId="p"
                      fill={BRAND.gold}
                      maxBarSize={expandedChart === "priority" ? 64 : 32}
                      onClick={(d) => {
                        const b = d?.payload as PriorityBucket | undefined
                        if (b?.priority) {
                          setExpandedChart(null)
                          openDetailModal({
                            title: `Prioritas ${b.label} (${b.total} Task)`,
                            subtitle: `${b.complete} selesai, ${b.inProgress} berjalan, ${b.toDo} to do`,
                            source: "filtered",
                            priority: b.priority,
                            initialTab: "pending",
                          })
                        }
                      }}
                      className="cursor-pointer"
                    />
                    <Bar
                      dataKey="toDo"
                      name="To Do"
                      stackId="p"
                      fill={BRAND.crimson}
                      radius={[4, 4, 0, 0]}
                      maxBarSize={expandedChart === "priority" ? 64 : 32}
                      onClick={(d) => {
                        const b = d?.payload as PriorityBucket | undefined
                        if (b?.priority) {
                          setExpandedChart(null)
                          openDetailModal({
                            title: `Prioritas ${b.label} (${b.total} Task)`,
                            subtitle: `${b.complete} selesai, ${b.inProgress} berjalan, ${b.toDo} to do`,
                            source: "filtered",
                            priority: b.priority,
                            initialTab: "pending",
                          })
                        }
                      }}
                      className="cursor-pointer"
                    >
                      {expandedChart === "priority" && (
                        <LabelList
                          dataKey="total"
                          position="top"
                          offset={8}
                          style={{ fontSize: 12, fontWeight: 700, fill: "var(--foreground)" }}
                        />
                      )}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* BAND 4: Scorecard 3 Pilar (Clickable Numbers -> Detail Popup) & Detail Task Table */}
        <section aria-label="Ringkasan Laporan dan Detail Task">
          <Tabs defaultValue="summary" className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <TabsList className="no-print h-auto bg-[#e7f0fa] p-1 dark:bg-[#10243b]">
                <TabsTrigger value="summary" className="min-h-[38px] px-4 text-xs font-semibold">
                  Ringkasan 3 Tim
                </TabsTrigger>
                <TabsTrigger value="tasks" className="min-h-[38px] px-4 text-xs font-semibold">
                  Detail Task ClickUp ({tasks.length})
                </TabsTrigger>
              </TabsList>

              <div className="text-xs text-[#475d75] dark:text-[#9fb3c8]">
                ClickUp Assignee terisi: <strong className="text-[#092f60] dark:text-[#edf5ff]">{syncMeta.clickupAssignedCount}</strong> / {syncMeta.totalTasks} &middot;{" "}
                Tanpa Due Date: <strong className="text-[#092f60] dark:text-[#edf5ff]">{syncMeta.unscheduledCount}</strong> (tiket perbaikan HW)
              </div>
            </div>

            <TabsContent value="summary" className="m-0">
              <div className="grid gap-4 md:grid-cols-3">
                {pillarComparison.map((p) => {
                  const pctDone = p.total > 0 ? Math.round((p.complete / p.total) * 100) : 0
                  const pctWip = p.total > 0 ? Math.round((p.inProgress / p.total) * 100) : 0
                  const pillarBlockedCount = allTasks.filter(
                    (t) => t.pillar === p.pillar && Boolean(t.blockerNote)
                  ).length

                  return (
                    <Card key={p.pillar} className="print-break-avoid border-border/90">
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between gap-2">
                          <CardTitle className="text-sm font-bold text-[#092f60] dark:text-[#edf5ff]">
                            {p.pillar}
                          </CardTitle>
                          <div className="flex items-center gap-1.5">
                            {pillarBlockedCount > 0 && (
                              <Badge
                                variant="outline"
                                className="border-[#f5b313]/50 bg-[#f5b313]/15 text-[#925e00] tabular-nums dark:text-[#fcd34d]"
                              >
                                {pillarBlockedCount} kendala
                              </Badge>
                            )}
                            <Badge
                              variant="outline"
                              className="border-[#092f60]/25 bg-[#f3f7fc] text-[#092f60] tabular-nums dark:bg-[#10243b] dark:text-[#edf5ff]"
                            >
                              {p.total} task
                            </Badge>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <div className="grid grid-cols-3 gap-2 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              openDetailModal({
                                title: `Target ${p.pillar} (${p.targetCount} Task)`,
                                subtitle: `${filters.horizonLabel} · ${p.complete} selesai, ${Math.max(0, p.targetCount - p.complete)} belum selesai`,
                                source: "all",
                                pillar: p.pillar,
                                onlyHorizonTarget: p.targetCount > 0,
                                initialTab: "all",
                              })
                            }
                            className="min-h-[56px] rounded-lg border border-transparent bg-[#f3f7fc] py-2 transition-colors hover:border-[#092f60]/40 hover:bg-[#e7f0fa] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4386c4] dark:bg-[#10243b] dark:hover:bg-[#17314e]"
                          >
                            <div className="text-lg font-extrabold text-[#092f60] tabular-nums dark:text-[#edf5ff]">
                              {p.targetCount}
                            </div>
                            <div className="text-[11px] font-semibold text-[#475d75] underline decoration-dotted dark:text-[#9fb3c8]">
                              Target
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              openDetailModal({
                                title: `Selesai — ${p.pillar} (${p.complete} Task)`,
                                subtitle: `Daftar pekerjaan yang sudah selesai pada ${p.pillar}`,
                                source: "all",
                                pillar: p.pillar,
                                onlyStatus: "complete",
                                initialTab: "done",
                              })
                            }
                            className="min-h-[56px] rounded-lg border border-transparent bg-[#159c9b]/10 py-2 transition-colors hover:border-[#159c9b]/50 hover:bg-[#159c9b]/18 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4386c4]"
                          >
                            <div className="text-lg font-extrabold text-[#0f766e] tabular-nums dark:text-[#5eead4]">
                              {p.complete}
                            </div>
                            <div className="text-[11px] font-semibold text-[#0f766e] underline decoration-dotted dark:text-[#5eead4]">
                              Selesai
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              openDetailModal({
                                title: `Sedang Berjalan — ${p.pillar} (${p.inProgress} Task)`,
                                subtitle: `Daftar task in progress beserta kendala & rencana penyelesaian`,
                                source: "all",
                                pillar: p.pillar,
                                onlyStatus: "in progress",
                                initialTab: "pending",
                              })
                            }
                            className="min-h-[56px] rounded-lg border border-transparent bg-[#f5b313]/15 py-2 transition-colors hover:border-[#d99b00]/60 hover:bg-[#f5b313]/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4386c4]"
                          >
                            <div className="text-lg font-extrabold text-[#925e00] tabular-nums dark:text-[#fcd34d]">
                              {p.inProgress}
                            </div>
                            <div className="text-[11px] font-semibold text-[#925e00] underline decoration-dotted dark:text-[#fcd34d]">
                              Berjalan
                            </div>
                          </button>
                        </div>

                        <div className="space-y-1">
                          <div className="flex justify-between text-xs font-semibold">
                            <span className="text-[#475d75] dark:text-[#9fb3c8]">Progres Keseluruhan</span>
                            <span className="text-[#092f60] tabular-nums dark:text-[#edf5ff]">
                              {p.realisasiPct}% selesai ({p.weightedPct}% dgn WIP)
                            </span>
                          </div>
                          <div
                            className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#dce5ef] dark:bg-[#223b57]"
                            role="progressbar"
                            aria-valuenow={Math.round(p.weightedPct)}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-label={`Progres ${p.pillar}`}
                          >
                            <div style={{ width: `${pctDone}%` }} className="bg-[#159c9b]" />
                            <div style={{ width: `${pctWip}%` }} className="bg-[#f5b313]" />
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            openDetailModal({
                              title: `Rincian ${p.pillar} (${p.total} Task)`,
                              subtitle: `Semua task, status selesai/belum, kendala, dan solusi`,
                              source: "all",
                              pillar: p.pillar,
                              initialTab: "all",
                            })
                          }
                          className="no-print flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg border border-[#092f60]/25 bg-white text-xs font-semibold text-[#092f60] transition-colors hover:bg-[#e7f0fa] dark:border-[#36516f] dark:bg-[#10243b] dark:text-[#edf5ff] dark:hover:bg-[#17314e]"
                        >
                          <span>Rincian Task</span>
                          <ChevronRightIcon className="size-3.5" aria-hidden="true" />
                        </button>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            </TabsContent>

            <TabsContent value="tasks" className="m-0">
              <Card className="border-border/90">
                <CardHeader className="no-print pb-3">
                  <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    <div className="relative w-full md:max-w-sm">
                      <SearchIcon
                        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#475d75]"
                        aria-hidden="true"
                      />
                      <Input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Cari kode, judul task, kendala, solusi, atau PIC..."
                        aria-label="Cari task ClickUp"
                        className="min-h-[42px] pl-9"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <SlidersHorizontalIcon className="size-4 text-[#475d75]" aria-hidden="true" />
                      <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        aria-label="Filter status task"
                        className="min-h-[42px] rounded-lg border border-input bg-background px-3 text-xs font-medium text-foreground"
                      >
                        <option value="ALL">Semua Status</option>
                        <option value="complete">Selesai</option>
                        <option value="in progress">Berjalan</option>
                        <option value="to do">To Do</option>
                      </select>
                      <select
                        value={priorityFilter}
                        onChange={(e) => setPriorityFilter(e.target.value)}
                        aria-label="Filter prioritas task"
                        className="min-h-[42px] rounded-lg border border-input bg-background px-3 text-xs font-medium text-foreground"
                      >
                        <option value="ALL">Semua Prioritas</option>
                        <option value="urgent">Urgent</option>
                        <option value="high">High</option>
                        <option value="normal">Normal</option>
                        <option value="low">Low</option>
                      </select>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {filteredTableTasks.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border p-8 text-center">
                      <p className="text-sm font-semibold text-[#092f60] dark:text-[#edf5ff]">
                        Tidak ada task yang cocok dengan filter saat ini.
                      </p>
                      <p className="mt-1 text-xs text-[#475d75] dark:text-[#9fb3c8]">
                        Ubah kata kunci pencarian atau reset filter status/prioritas untuk menampilkan daftar task.
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        className="mt-3 min-h-[40px]"
                        onClick={() => {
                          setSearchQuery("")
                          setStatusFilter("ALL")
                          setPriorityFilter("ALL")
                        }}
                      >
                        Reset Filter Tabel
                      </Button>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[840px] text-left text-xs">
                        <thead>
                          <tr className="border-b border-border text-[11px] font-bold text-[#475d75] uppercase dark:text-[#9fb3c8]">
                            <th className="py-2.5 pr-3">Task &amp; Modul</th>
                            <th className="px-3 py-2.5">PIC</th>
                            <th className="px-3 py-2.5">Prioritas</th>
                            <th className="px-3 py-2.5">Status</th>
                            <th className="px-3 py-2.5">Kendala / Solusi</th>
                            <th className="px-3 py-2.5">Due Date</th>
                            <th className="py-2.5 pl-3 text-right">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/70">
                          {filteredTableTasks.map((t) => (
                            <tr
                              key={t.id}
                              className="transition-colors hover:bg-[#f3f7fc] dark:hover:bg-[#17314e]/60"
                            >
                              <td className="py-2.5 pr-3">
                                <div className="font-semibold text-[#092f60] dark:text-[#edf5ff]">
                                  {t.title}
                                </div>
                                <div className="mt-0.5 text-[11px] text-[#475d75] dark:text-[#9fb3c8]">
                                  {t.pillar} &middot; {t.listName}
                                </div>
                              </td>
                              <td className="px-3 py-2.5 whitespace-nowrap">
                                <div className="font-medium text-[#142b49] dark:text-[#e8f0fa]">
                                  {t.assignees.join(", ") || "Unassigned"}
                                </div>
                                <div className="text-[10px] text-[#475d75] dark:text-[#9fb3c8]">
                                  {t.assigneeSource === "clickup" ? "ClickUp" : "Mapping PIC"}
                                </div>
                              </td>
                              <td className="px-3 py-2.5 whitespace-nowrap">
                                <Badge variant="outline" className={priorityBadgeClass(t.priority)}>
                                  {formatPriorityLabel(t.priority)}
                                </Badge>
                              </td>
                              <td className="px-3 py-2.5 whitespace-nowrap">
                                <Badge variant="outline" className={statusBadgeClass(t.status)}>
                                  {formatStatusLabel(t.status)}
                                </Badge>
                              </td>
                              <td className="max-w-[220px] px-3 py-2.5">
                                {t.blockerNote || t.solutionNote ? (
                                  <div className="space-y-0.5 text-[11px]">
                                    {t.blockerNote && (
                                      <div className="truncate font-medium text-[#b91c1c] dark:text-[#fca5a5]">
                                        Kendala: {t.blockerNote}
                                      </div>
                                    )}
                                    {t.solutionNote && (
                                      <div className="truncate font-medium text-[#0f766e] dark:text-[#5eead4]">
                                        Solusi: {t.solutionNote}
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-[11px] text-[#475d75] dark:text-[#9fb3c8]">-</span>
                                )}
                              </td>
                              <td className="px-3 py-2.5 whitespace-nowrap tabular-nums">
                                <span
                                  className={
                                    t.isOverdue
                                      ? "font-bold text-[#b91c1c] dark:text-[#fca5a5]"
                                      : "text-[#475d75] dark:text-[#9fb3c8]"
                                  }
                                >
                                  {t.dueDate ?? "-"}
                                </span>
                              </td>
                              <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  {t.blockerNote || t.solutionNote ? (
                                    <button
                                      type="button"
                                      onClick={() => startEditNotes(t)}
                                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#159c9b]/45 bg-[#159c9b]/12 px-3 text-[11px] font-semibold text-[#0f766e] transition-all duration-150 hover:border-[#159c9b] hover:bg-[#159c9b] hover:text-white active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#159c9b] dark:border-[#2ec4c2]/45 dark:bg-[#2ec4c2]/15 dark:text-[#5eead4] dark:hover:bg-[#159c9b] dark:hover:text-white"
                                    >
                                      <PencilLineIcon className="size-3.5" aria-hidden="true" />
                                      <span>Ubah</span>
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => startEditNotes(t)}
                                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#092f60] px-3 text-[11px] font-semibold text-white shadow-xs transition-all duration-150 hover:bg-[#07539a] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4386c4] dark:bg-[#1773b8] dark:hover:bg-[#3894e0]"
                                    >
                                      <MessageSquarePlusIcon className="size-3.5" aria-hidden="true" />
                                      <span>Catatan</span>
                                    </button>
                                  )}
                                  {t.url && (
                                    <a
                                      href={t.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      aria-label={`Buka ${t.code} di ClickUp`}
                                      title="Buka task di ClickUp"
                                      className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#07539a]/30 bg-[#eef5fc] px-2.5 text-[11px] font-semibold text-[#07539a] transition-all duration-150 hover:border-[#07539a] hover:bg-[#07539a] hover:text-white active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4386c4] dark:border-[#3894e0]/35 dark:bg-[#17314e] dark:text-[#7dd3fc] dark:hover:bg-[#1773b8] dark:hover:text-white"
                                    >
                                      <span>ClickUp</span>
                                      <ExternalLinkIcon className="size-3" aria-hidden="true" />
                                    </a>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </section>
        </>
        )}

        {/* Compact 1-Task Edit Kendala & Solusi Dialog (for inline edit from Detail Task tab) */}
        <Dialog
          open={editingTask !== null}
          onOpenChange={(open) => {
            if (!open) setEditingTask(null)
          }}
        >
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Catatan Kendala &amp; Solusi</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSaveNotes} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="dash-edit-blocker" className="text-xs font-bold text-[#b91c1c] dark:text-[#fca5a5]">
                  Kendala / Hambatan
                </Label>
                <Textarea
                  id="dash-edit-blocker"
                  value={draftBlocker}
                  onChange={(e) => setDraftBlocker(e.target.value)}
                  rows={3}
                  placeholder="Tulis kendala teknis, ketergantungan divisi, atau alasan belum selesai..."
                  className="text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="dash-edit-solution" className="text-xs font-bold text-[#0f766e] dark:text-[#5eead4]">
                  Solusi / Rencana Tindak Lanjut
                </Label>
                <Textarea
                  id="dash-edit-solution"
                  value={draftSolution}
                  onChange={(e) => setDraftSolution(e.target.value)}
                  rows={3}
                  placeholder="Tulis langkah penyelesaian, PIC bantuan, atau estimasi target baru..."
                  className="text-xs"
                />
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  disabled={savingNote}
                  onClick={() => setEditingTask(null)}
                  className="min-h-[40px]"
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  disabled={savingNote}
                  className="min-h-[40px] bg-[#092f60] text-white hover:bg-[#07539a]"
                >
                  {savingNote ? "Menyimpan..." : "Simpan"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Sync ClickUp Modal (Escape-closable, keyboard accessible) */}
        <Dialog open={syncOpen} onOpenChange={setSyncOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Sinkronisasi Data ClickUp</DialogTitle>
              <DialogDescription>
                Tarik update terbaru dari Space Triatama Group (catatan kendala &amp; solusi tetap dipertahankan).
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSyncSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Metode Sync">
                <button
                  type="button"
                  role="radio"
                  aria-checked={syncMode === "api"}
                  onClick={() => setSyncMode("api")}
                  className={`min-h-[44px] rounded-lg border px-3 text-xs font-semibold ${
                    syncMode === "api"
                      ? "border-[#092f60] bg-[#e7f0fa] text-[#092f60] dark:border-[#3894e0] dark:bg-[#17314e] dark:text-white"
                      : "border-border text-[#475d75] dark:text-[#9fb3c8]"
                  }`}
                >
                  Live ClickUp API
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={syncMode === "snapshot"}
                  onClick={() => setSyncMode("snapshot")}
                  className={`min-h-[44px] rounded-lg border px-3 text-xs font-semibold ${
                    syncMode === "snapshot"
                      ? "border-[#092f60] bg-[#e7f0fa] text-[#092f60] dark:border-[#3894e0] dark:bg-[#17314e] dark:text-white"
                      : "border-border text-[#475d75] dark:text-[#9fb3c8]"
                  }`}
                >
                  Muat Ulang Snapshot
                </button>
              </div>

              {syncMode === "api" ? (
                <div className="space-y-2">
                  <Label htmlFor="clickup_api_token">
                    ClickUp Personal API Token {syncMeta.hasApiToken ? "(opsional, .env sudah terisi)" : "(wajib jika belum di .env)"}
                  </Label>
                  <Input
                    id="clickup_api_token"
                    type="password"
                    value={apiToken}
                    onChange={(e) => setApiToken(e.target.value)}
                    placeholder="pk_..."
                    autoComplete="off"
                  />
                  <p className="text-[11px] text-[#475d75] dark:text-[#9fb3c8]">
                    Ambil di ClickUp: <strong>Avatar &gt; Settings &gt; Apps &gt; API Token</strong>.
                  </p>
                  <label className="flex items-center gap-2 pt-1 text-xs text-[#142b49] dark:text-[#e8f0fa]">
                    <input
                      type="checkbox"
                      checked={saveToken}
                      onChange={(e) => setSaveToken(e.target.checked)}
                      className="size-4 rounded border-input accent-[#092f60]"
                    />
                    <span>Simpan token permanen ke .env (sekali isi untuk sync berikutnya)</span>
                  </label>
                </div>
              ) : (
                <p className="rounded-lg border border-[#f5b313]/45 bg-[#f5b313]/12 p-3 text-xs text-[#925e00] dark:text-[#fcd34d]">
                  Mode Snapshot hanya memuat file lokal terakhir ({syncMeta.lastSyncedAt}), tidak menarik komentar baru dari ClickUp. Gunakan <strong>Live ClickUp API</strong> untuk data real-time.
                </p>
              )}

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSyncOpen(false)}
                  className="min-h-[42px]"
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  disabled={syncBusy || (syncMode === "api" && !syncMeta.hasApiToken && !apiToken.trim())}
                  className="min-h-[42px] bg-[#092f60] text-white hover:bg-[#07539a]"
                >
                  {syncBusy ? "Menyinkronkan..." : "Jalankan Sync"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </AppLayout>
  )
}
