import * as React from "react"
import { Link, router } from "@inertiajs/react"
import {
  ArrowLeftIcon,
  DownloadIcon,
  ExternalLinkIcon,
  MessageSquarePlusIcon,
  PencilLineIcon,
  PrinterIcon,
  SearchIcon,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { AppLayout } from "@/layouts/app-layout"

interface TaskRow {
  id: string
  code: string
  title: string
  pillar: string
  listId: string | null
  listName: string
  status: string
  priority: string
  assignees: string[]
  primaryAssignee: string
  dueDate: string | null
  isOverdue: boolean
  blockerNote: string | null
  solutionNote: string | null
  url: string | null
}

interface ManagementTasksPageProps {
  pageTitle: string
  horizon: "week" | "month" | "quarter"
  horizonLabel: string
  activeFilters: {
    pillar: string
    assignee: string
    listId: string
    priority: string
    status: string
    onlyTarget: boolean
  }
  counts: {
    total: number
    done: number
    wip: number
    todo: number
    pending: number
    blocked: number
  }
  tasks: TaskRow[]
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

export default function ManagementTasksPage({
  pageTitle,
  horizon,
  horizonLabel,
  activeFilters,
  counts,
  tasks,
}: ManagementTasksPageProps) {
  const [tab, setTab] = React.useState<"all" | "done" | "pending" | "blocked">("all")
  const [search, setSearch] = React.useState("")
  const [prioFilter, setPrioFilter] = React.useState("ALL")

  const [editingTask, setEditingTask] = React.useState<TaskRow | null>(null)
  const [draftBlocker, setDraftBlocker] = React.useState("")
  const [draftSolution, setDraftSolution] = React.useState("")
  const [savingNote, setSavingNote] = React.useState(false)

  const openNoteEditor = (task: TaskRow) => {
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

  const visibleTasks = React.useMemo(() => {
    const q = search.trim().toLowerCase()
    return tasks.filter((t) => {
      if (tab === "done" && t.status !== "complete") return false
      if (tab === "pending" && t.status === "complete") return false
      if (tab === "blocked" && !t.blockerNote) return false
      if (prioFilter !== "ALL" && t.priority !== prioFilter) return false
      if (q) {
        const hay = `${t.code} ${t.title} ${t.pillar} ${t.listName} ${t.assignees.join(" ")} ${t.blockerNote ?? ""} ${t.solutionNote ?? ""}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [prioFilter, search, tab, tasks])

  const exportUrl = React.useMemo(() => {
    const qs = new URLSearchParams({
      horizon,
      pillar: activeFilters.pillar || "ALL",
      assignee: activeFilters.assignee || "ALL",
    })
    return `/dasboardManagement/export?${qs.toString()}`
  }, [activeFilters.assignee, activeFilters.pillar, horizon])

  const backUrl = `/dasboardManagement?horizon=${encodeURIComponent(horizon)}`

  return (
    <AppLayout title={pageTitle}>
      <div className="space-y-4 pb-8">
        {/* Compact Header */}
        <section className="rounded-2xl border border-[#cfe0f2] bg-gradient-to-br from-[#e7f2ff] via-[#f2f8ff] to-white p-4 sm:p-5 dark:border-[#29435f] dark:from-[#0f2947] dark:via-[#142b46] dark:to-[#10243b]">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#07539a] dark:text-[#7dd3fc]">
                <span aria-hidden="true" className="h-[3px] w-6 rounded-full bg-[#f5b313]" />
                <span>{horizonLabel}</span>
                <span aria-hidden="true">&middot;</span>
                <span>{counts.total} Task</span>
              </div>
              <h1 className="text-xl font-bold tracking-tight text-[#092f60] sm:text-2xl dark:text-[#edf5ff]">
                {pageTitle}
              </h1>
            </div>

            <div className="no-print flex flex-wrap items-center gap-2">
              <Link
                href={backUrl}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#092f60]/25 bg-white px-3 text-xs font-semibold text-[#092f60] hover:bg-[#e7f0fa] dark:border-[#36516f] dark:bg-[#142b46] dark:text-[#edf5ff] dark:hover:bg-[#1a3859]"
              >
                <ArrowLeftIcon className="size-3.5" aria-hidden="true" />
                <span>Dashboard</span>
              </Link>
              <a
                href={exportUrl}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#092f60]/25 bg-white px-3 text-xs font-semibold text-[#092f60] hover:bg-[#e7f0fa] dark:border-[#36516f] dark:bg-[#142b46] dark:text-[#edf5ff] dark:hover:bg-[#1a3859]"
              >
                <DownloadIcon className="size-3.5" aria-hidden="true" />
                <span>Export CSV</span>
              </a>
              <Button
                type="button"
                onClick={() => window.print()}
                className="min-h-[40px] gap-1.5 bg-[#092f60] text-xs text-white hover:bg-[#07539a] dark:bg-[#1773b8] dark:hover:bg-[#3894e0]"
              >
                <PrinterIcon className="size-3.5" aria-hidden="true" />
                <span>Cetak</span>
              </Button>
            </div>
          </div>

          {/* Filter Pills & Search */}
          <div className="no-print mt-4 flex flex-col gap-3 border-t border-[#cfe0f2]/80 pt-3.5 md:flex-row md:items-center md:justify-between dark:border-[#29435f]">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter status task">
              {[
                { key: "all", label: `Semua (${counts.total})` },
                { key: "done", label: `Selesai (${counts.done})` },
                { key: "pending", label: `Belum Selesai (${counts.pending})` },
                { key: "blocked", label: `Ada Kendala (${counts.blocked})` },
              ].map((item) => {
                const active = tab === item.key
                return (
                  <button
                    key={item.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTab(item.key as "all" | "done" | "pending" | "blocked")}
                    className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                      active
                        ? "bg-[#092f60] text-white dark:bg-[#1773b8]"
                        : "bg-white/90 text-[#475d75] ring-1 ring-[#cfe0f2] hover:bg-[#e7f0fa] hover:text-[#092f60] dark:bg-[#10243b] dark:text-[#cbd5e1] dark:ring-[#29435f] dark:hover:bg-[#17314e]"
                    }`}
                  >
                    {item.label}
                  </button>
                )
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-64">
                <SearchIcon
                  className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-[#475d75]"
                  aria-hidden="true"
                />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari task, PIC, kendala, solusi..."
                  aria-label="Cari task"
                  className="h-9 bg-white pl-8 text-xs dark:bg-[#142b46]"
                />
              </div>
              <select
                value={prioFilter}
                onChange={(e) => setPrioFilter(e.target.value)}
                aria-label="Filter prioritas"
                className="h-9 rounded-lg border border-input bg-white px-2.5 text-xs font-medium text-foreground dark:bg-[#142b46]"
              >
                <option value="ALL">Semua Prioritas</option>
                <option value="urgent">Urgent</option>
                <option value="high">High</option>
                <option value="normal">Normal</option>
                <option value="low">Low</option>
              </select>
            </div>
          </div>
        </section>

        {/* Full-Width Executive Table */}
        <Card className="border-border/90">
          <CardContent className="p-0">
            {visibleTasks.length === 0 ? (
              <div className="p-10 text-center">
                <p className="text-sm font-semibold text-[#092f60] dark:text-[#edf5ff]">
                  Tidak ada task pada filter ini.
                </p>
                <p className="mt-1 text-xs text-[#475d75] dark:text-[#9fb3c8]">
                  Pilih tab &ldquo;Semua&rdquo; atau hapus kata kunci pencarian untuk menampilkan seluruh task.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  className="mt-3 min-h-[38px]"
                  onClick={() => {
                    setTab("all")
                    setSearch("")
                    setPrioFilter("ALL")
                  }}
                >
                  Reset Filter
                </Button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[980px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-border bg-[#f8fbff] text-[11px] font-bold text-[#475d75] uppercase dark:bg-[#10243b] dark:text-[#9fb3c8]">
                      <th className="w-10 px-4 py-3 text-center">No</th>
                      <th className="min-w-[270px] px-3 py-3">Task &amp; Modul</th>
                      <th className="px-3 py-3">PIC</th>
                      <th className="px-3 py-3">Prioritas</th>
                      <th className="px-3 py-3">Status</th>
                      <th className="px-3 py-3">Due Date</th>
                      <th className="min-w-[170px] max-w-[220px] px-3 py-3">Kendala</th>
                      <th className="min-w-[180px] max-w-[230px] px-3 py-3">Solusi / Tindak Lanjut</th>
                      <th className="no-print w-[178px] px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {visibleTasks.map((t, idx) => (
                      <tr
                        key={t.id}
                        className="align-top transition-colors hover:bg-[#f3f7fc] dark:hover:bg-[#17314e]/60"
                      >
                        <td className="px-4 py-3 text-center font-semibold text-[#475d75] tabular-nums dark:text-[#9fb3c8]">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-3">
                          <div className="font-semibold text-[#092f60] dark:text-[#edf5ff]">
                            {t.title}
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#475d75] dark:text-[#9fb3c8]">
                            {t.pillar} &middot; {t.listName}
                          </div>
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap font-medium text-[#142b49] dark:text-[#e8f0fa]">
                          {t.assignees.join(", ") || "Unassigned"}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          <Badge variant="outline" className={priorityBadgeClass(t.priority)}>
                            {formatPriorityLabel(t.priority)}
                          </Badge>
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          <Badge variant="outline" className={statusBadgeClass(t.status)}>
                            {formatStatusLabel(t.status)}
                          </Badge>
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap tabular-nums">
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
                        <td className="px-3 py-3 leading-relaxed">
                          {t.blockerNote ? (
                            <span className="font-medium text-[#b91c1c] dark:text-[#fca5a5]">
                              {t.blockerNote}
                            </span>
                          ) : (
                            <span className="text-[#475d75] dark:text-[#9fb3c8]">-</span>
                          )}
                        </td>
                        <td className="px-3 py-3 leading-relaxed">
                          {t.solutionNote ? (
                            <span className="font-medium text-[#0f766e] dark:text-[#5eead4]">
                              {t.solutionNote}
                            </span>
                          ) : (
                            <span className="text-[#475d75] dark:text-[#9fb3c8]">-</span>
                          )}
                        </td>
                        <td className="no-print px-4 py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {t.blockerNote || t.solutionNote ? (
                              <button
                                type="button"
                                onClick={() => openNoteEditor(t)}
                                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#159c9b]/45 bg-[#159c9b]/12 px-3 text-[11px] font-semibold text-[#0f766e] transition-all duration-150 hover:border-[#159c9b] hover:bg-[#159c9b] hover:text-white active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#159c9b] dark:border-[#2ec4c2]/45 dark:bg-[#2ec4c2]/15 dark:text-[#5eead4] dark:hover:bg-[#159c9b] dark:hover:text-white"
                              >
                                <PencilLineIcon className="size-3.5" aria-hidden="true" />
                                <span>Ubah</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => openNoteEditor(t)}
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

        {/* Focused 1-Task Edit Kendala & Solusi Dialog */}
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
                <Label htmlFor="edit-blocker" className="text-xs font-bold text-[#b91c1c] dark:text-[#fca5a5]">
                  Kendala / Hambatan
                </Label>
                <Textarea
                  id="edit-blocker"
                  value={draftBlocker}
                  onChange={(e) => setDraftBlocker(e.target.value)}
                  rows={3}
                  placeholder="Tulis kendala teknis, ketergantungan divisi, atau alasan belum selesai..."
                  className="text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-solution" className="text-xs font-bold text-[#0f766e] dark:text-[#5eead4]">
                  Solusi / Rencana Tindak Lanjut
                </Label>
                <Textarea
                  id="edit-solution"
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
      </div>
    </AppLayout>
  )
}
