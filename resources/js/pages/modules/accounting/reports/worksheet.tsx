import * as React from "react"
import { router } from "@inertiajs/react"
import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  DownloadIcon,
  SearchIcon,
} from "lucide-react"

import {
  NeracaCompanyOption,
  NeracaDiagnostics,
  NeracaDiagnosticsAlert,
  NeracaHeaderBar,
} from "@/components/accounting/neraca-header-bar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { AppLayout } from "@/layouts/app-layout"
import {
  formatDateId,
  formatIdr,
  formatIdrOrDash,
  parseDecimal,
} from "@/lib/accounting-format"

interface WorksheetRow {
  id: number
  code: string
  name: string
  normal_balance: string
  groups: "neraca" | "laba-rugi"
  is_contra: boolean
  sa_debit: string
  sa_credit: string
  mutasi_debit: string
  mutasi_credit: string
  adj_debit: string
  adj_credit: string
  ending_debit: string
  ending_credit: string
  lr_debit: string
  lr_credit: string
  neraca_debit: string
  neraca_credit: string
}

interface WorksheetReport {
  date_from: string
  date_end: string
  include_draft: boolean
  only_active: boolean
  total_level5_count: number
  displayed_count: number
  rows: WorksheetRow[]
  subtotals: {
    sa_debit: string
    sa_credit: string
    mutasi_debit: string
    mutasi_credit: string
    adj_debit: string
    adj_credit: string
    ending_debit: string
    ending_credit: string
    lr_debit: string
    lr_credit: string
    neraca_debit: string
    neraca_credit: string
  }
  net_income_row: {
    label: string
    lr_net_income: string
    neraca_net_income: string
    lr_debit: string
    lr_credit: string
    neraca_debit: string
    neraca_credit: string
    lr_vs_neraca_diff: string
  }
  grand_totals: {
    lr_debit: string
    lr_credit: string
    neraca_debit: string
    neraca_credit: string
  }
  summary: {
    ending_difference: string
    lr_net_income: string
    neraca_net_income: string
    lr_vs_neraca_diff: string
    is_balanced: boolean
  }
  diagnostics: NeracaDiagnostics
}

interface WorksheetPageProps {
  companies: NeracaCompanyOption[]
  activeCompanyId: number | null
  latestJournalDate: string | null
  filters: {
    date_from: string
    date_end: string
    include_draft: boolean
    only_active: boolean
  }
  report: WorksheetReport | null
}

export default function WorksheetPage({
  companies,
  activeCompanyId,
  latestJournalDate,
  filters,
  report,
}: WorksheetPageProps) {
  const [dateFrom, setDateFrom] = React.useState(filters.date_from)
  const [dateEnd, setDateEnd] = React.useState(filters.date_end)
  const [includeDraft, setIncludeDraft] = React.useState(filters.include_draft)
  const [onlyActive, setOnlyActive] = React.useState(filters.only_active)
  const [searchTerm, setSearchTerm] = React.useState("")
  const [groupFilter, setGroupFilter] = React.useState<
    "all" | "neraca" | "laba-rugi"
  >("all")

  React.useEffect(() => {
    setDateFrom(filters.date_from)
    setDateEnd(filters.date_end)
    setIncludeDraft(filters.include_draft)
    setOnlyActive(filters.only_active)
  }, [filters])

  const activeCompany = React.useMemo(
    () => companies.find((c) => c.id === activeCompanyId) ?? null,
    [companies, activeCompanyId]
  )

  const visitWithParams = (
    overrides: Record<string, string | number | boolean | undefined>
  ) => {
    const merged: Record<string, string | number | boolean | undefined> = {
      company_id: activeCompanyId ? String(activeCompanyId) : "",
      date_from: dateFrom,
      date_end: dateEnd,
      include_draft: includeDraft ? "1" : "",
      only_active: onlyActive ? "1" : "0",
      ...overrides,
    }
    const query: Record<string, string> = {}
    for (const [k, v] of Object.entries(merged)) {
      if (v !== undefined && v !== "" && v !== false) {
        query[k] = String(v)
      }
    }
    router.get("/accounting/reports/worksheet", query, {
      preserveState: true,
      preserveScroll: true,
      replace: true,
    })
  }

  const handleSwitchCompany = (companyId: number) => {
    router.get(
      "/accounting/reports/worksheet",
      {
        company_id: companyId,
        include_draft: includeDraft ? "1" : undefined,
        only_active: onlyActive ? "1" : "0",
      },
      { preserveState: false }
    )
  }

  const applyPreset = (from: string, end: string) => {
    setDateFrom(from)
    setDateEnd(end)
    visitWithParams({ date_from: from, date_end: end })
  }

  const latestYear = latestJournalDate?.slice(0, 4) ?? "2026"
  const latestMonthPrefix = latestJournalDate?.slice(0, 7) ?? "2026-03"

  const filteredRows = React.useMemo(() => {
    if (!report) return []
    const q = searchTerm.trim().toLowerCase()
    return report.rows.filter((row) => {
      if (groupFilter !== "all" && row.groups !== groupFilter) return false
      if (!q) return true
      return (
        row.code.toLowerCase().includes(q) || row.name.toLowerCase().includes(q)
      )
    })
  }, [report, searchTerm, groupFilter])

  const exportHref = React.useMemo(() => {
    const params = new URLSearchParams()
    if (activeCompanyId) params.set("company_id", String(activeCompanyId))
    if (dateFrom) params.set("date_from", dateFrom)
    if (dateEnd) params.set("date_end", dateEnd)
    if (includeDraft) params.set("include_draft", "1")
    params.set("only_active", onlyActive ? "1" : "0")
    return `/accounting/reports/worksheet/export?${params.toString()}`
  }, [activeCompanyId, dateFrom, dateEnd, includeDraft, onlyActive])

  return (
    <AppLayout title="Neraca Lajur (Worksheet 12 Kolom)">
      <div className="space-y-4">
        <NeracaHeaderBar
          activeTab="worksheet"
          companies={companies}
          activeCompanyId={activeCompanyId}
          latestJournalDate={latestJournalDate}
          onSwitchCompany={handleSwitchCompany}
        />

        {/* Filter Bar */}
        <Card className="border-border/80">
          <CardContent className="space-y-3 pt-4">
            <form
              onSubmit={(e) => {
                e.preventDefault()
                visitWithParams({ date_from: dateFrom, date_end: dateEnd })
              }}
              className="flex flex-wrap items-end justify-between gap-3"
            >
              <div className="flex flex-wrap items-end gap-2.5">
                <div className="space-y-1">
                  <label
                    htmlFor="ws-date-from"
                    className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
                  >
                    Dari Tanggal
                  </label>
                  <Input
                    id="ws-date-from"
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    className="h-9 w-40 bg-background font-mono text-xs"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="ws-date-end"
                    className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
                  >
                    Sampai Tanggal
                  </label>
                  <Input
                    id="ws-date-end"
                    type="date"
                    value={dateEnd}
                    onChange={(e) => setDateEnd(e.target.value)}
                    className="h-9 w-40 bg-background font-mono text-xs"
                  />
                </div>

                <Button type="submit" size="sm" className="h-9">
                  Tampilkan
                </Button>

                {latestJournalDate && (
                  <div className="flex flex-wrap items-center gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-9 text-xs"
                      onClick={() =>
                        applyPreset(`${latestYear}-01-01`, latestJournalDate)
                      }
                    >
                      YTD {latestYear}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-9 text-xs"
                      onClick={() =>
                        applyPreset(
                          `${latestMonthPrefix}-01`,
                          latestJournalDate
                        )
                      }
                    >
                      Bulan Terakhir
                    </Button>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setIncludeDraft(false)
                      visitWithParams({ include_draft: "" })
                    }}
                    className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                      !includeDraft
                        ? "bg-background text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Posting Saja
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIncludeDraft(true)
                      visitWithParams({ include_draft: "1" })
                    }}
                    className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                      includeDraft
                        ? "bg-amber-500 text-white shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    + Draft
                  </button>
                </div>

                <a
                  href={exportHref}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#092f60] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#0c3f7f] dark:bg-[#3894e0] dark:text-[#081526] dark:hover:bg-[#5aa8e8]"
                >
                  <DownloadIcon aria-hidden="true" className="size-3.5" />
                  Export Excel
                </a>
              </div>
            </form>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-64">
                  <SearchIcon
                    aria-hidden="true"
                    className="pointer-events-none absolute top-2.5 left-2.5 size-3.5 text-muted-foreground"
                  />
                  <Input
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Cari kode atau nama akun..."
                    aria-label="Cari akun di neraca lajur"
                    className="h-8 bg-background pl-8 text-xs"
                  />
                </div>

                <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5 text-xs">
                  {(
                    [
                      { key: "all", label: "Semua" },
                      { key: "neraca", label: "Neraca" },
                      { key: "laba-rugi", label: "Laba Rugi" },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setGroupFilter(item.key)}
                      className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                        groupFilter === item.key
                          ? "bg-background text-foreground shadow-xs"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                <Checkbox
                  checked={onlyActive}
                  onCheckedChange={(checked) => {
                    const next = Boolean(checked)
                    setOnlyActive(next)
                    visitWithParams({ only_active: next ? "1" : "0" })
                  }}
                />
                <span>Sembunyikan akun bersaldo 0</span>
              </label>
            </div>
          </CardContent>
        </Card>

        {!report ? (
          <Card className="border-border/80">
            <CardContent className="py-12 text-center text-sm text-muted-foreground">
              Pilih entitas PT untuk menampilkan Neraca Lajur.
            </CardContent>
          </Card>
        ) : (
          <>
            {/* 4-Card KPI Strip */}
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-xl border border-border/80 bg-card p-3.5">
                <div className="text-xs font-medium text-muted-foreground">
                  Saldo Akhir (Debet vs Kredit)
                </div>
                <div className="mt-1 font-mono text-sm font-bold tabular-nums text-foreground">
                  D: {formatIdr(report.subtotals.ending_debit)}
                </div>
                <div className="font-mono text-xs tabular-nums text-muted-foreground">
                  K: {formatIdr(report.subtotals.ending_credit)}
                </div>
              </div>

              <div className="rounded-xl border border-border/80 bg-card p-3.5">
                <div className="text-xs font-medium text-muted-foreground">
                  {report.net_income_row.label} — Kolom Laba Rugi
                </div>
                <div
                  className={`mt-1 font-mono text-base font-bold tabular-nums ${
                    parseDecimal(report.summary.lr_net_income) < 0
                      ? "text-rose-700 dark:text-rose-400"
                      : "text-[#0f7473] dark:text-[#4dd0cf]"
                  }`}
                >
                  Rp {formatIdr(report.summary.lr_net_income)}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  LR Kredit - LR Debit
                </div>
              </div>

              <div className="rounded-xl border border-border/80 bg-card p-3.5">
                <div className="text-xs font-medium text-muted-foreground">
                  {report.net_income_row.label} — Kolom Neraca
                </div>
                <div
                  className={`mt-1 font-mono text-base font-bold tabular-nums ${
                    parseDecimal(report.summary.neraca_net_income) < 0
                      ? "text-rose-700 dark:text-rose-400"
                      : "text-[#092f60] dark:text-[#6db8f7]"
                  }`}
                >
                  Rp {formatIdr(report.summary.neraca_net_income)}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  Neraca Debit - Neraca Kredit
                </div>
              </div>

              <div
                className={`rounded-xl border p-3.5 ${
                  report.summary.is_balanced
                    ? "border-[#159c9b]/40 bg-[#159c9b]/10 dark:bg-[#159c9b]/15"
                    : "border-amber-500/50 bg-amber-50/75 dark:bg-amber-950/25"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-muted-foreground">
                    Keseimbangan 12 Kolom
                  </span>
                  {report.summary.is_balanced ? (
                    <Badge className="gap-1 bg-[#159c9b] text-white hover:bg-[#159c9b]">
                      <CheckCircle2Icon aria-hidden="true" className="size-3" />
                      BALANCE
                    </Badge>
                  ) : (
                    <Badge
                      variant="outline"
                      className="gap-1 border-amber-600/60 bg-background text-amber-800 dark:text-amber-300"
                    >
                      <AlertTriangleIcon aria-hidden="true" className="size-3" />
                      SELISIH
                    </Badge>
                  )}
                </div>
                <div
                  className={`mt-1 font-mono text-base font-bold tabular-nums ${
                    report.summary.is_balanced
                      ? "text-[#0f7473] dark:text-[#4dd0cf]"
                      : "text-amber-800 dark:text-amber-300"
                  }`}
                >
                  Rp {formatIdr(report.summary.ending_difference)}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  Selisih LR vs Neraca: Rp{" "}
                  {formatIdr(report.summary.lr_vs_neraca_diff)}
                </div>
              </div>
            </div>

            <NeracaDiagnosticsAlert
              diagnostics={report.diagnostics}
              includeDraft={includeDraft}
              onToggleDraft={(next) => {
                setIncludeDraft(next)
                visitWithParams({ include_draft: next ? "1" : "" })
              }}
            />

            {/* 12-Column Sticky Worksheet Table */}
            <Card className="overflow-hidden border-border/80">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 px-4 py-2.5 text-xs">
                <span className="font-semibold text-[#092f60] dark:text-[#edf5ff]">
                  Neraca Lajur — {activeCompany?.name} (
                  {formatDateId(report.date_from)} s/d{" "}
                  {formatDateId(report.date_end)})
                </span>
                <span className="text-muted-foreground">
                  Geser horizontal untuk melihat seluruh 12 kolom •{" "}
                  {filteredRows.length.toLocaleString("id-ID")} akun
                </span>
              </div>

              <div className="max-h-[68vh] overflow-auto">
                <table className="w-max min-w-full border-collapse text-xs">
                  <thead className="sticky top-0 z-20 text-white">
                    <tr className="bg-[#092f60] dark:bg-[#132944]">
                      <th
                        rowSpan={2}
                        className="sticky left-0 z-30 w-32 border-r border-b border-white/20 bg-[#092f60] px-3 py-2 text-left font-semibold dark:bg-[#132944]"
                      >
                        Kode Akun
                      </th>
                      <th
                        rowSpan={2}
                        className="sticky left-32 z-30 w-56 border-r border-b border-white/20 bg-[#092f60] px-3 py-2 text-left font-semibold dark:bg-[#132944]"
                      >
                        Nama Akun
                      </th>
                      <th
                        colSpan={2}
                        className="border-r border-b border-white/20 px-2 py-1.5 text-center font-semibold"
                      >
                        Saldo Awal
                      </th>
                      <th
                        colSpan={2}
                        className="border-r border-b border-white/20 px-2 py-1.5 text-center font-semibold"
                      >
                        Mutasi
                      </th>
                      <th
                        colSpan={2}
                        className="border-r border-b border-white/20 px-2 py-1.5 text-center font-semibold"
                      >
                        Jurnal Penyesuaian
                      </th>
                      <th
                        colSpan={2}
                        className="border-r border-b border-white/20 bg-[#0d3e7a] px-2 py-1.5 text-center font-semibold dark:bg-[#1a3a63]"
                      >
                        Saldo Akhir
                      </th>
                      <th
                        colSpan={2}
                        className="border-r border-b border-white/20 bg-[#159c9b] px-2 py-1.5 text-center font-semibold dark:bg-[#106d6c]"
                      >
                        Laba Rugi
                      </th>
                      <th
                        colSpan={2}
                        className="border-b border-white/20 bg-[#092f60] px-2 py-1.5 text-center font-semibold dark:bg-[#132944]"
                      >
                        Neraca
                      </th>
                    </tr>
                    <tr className="bg-[#0b3870] text-[11px] dark:bg-[#183456]">
                      <th className="w-32 border-r border-white/15 px-2.5 py-1.5 text-right font-semibold">
                        Debit
                      </th>
                      <th className="w-32 border-r border-white/15 px-2.5 py-1.5 text-right font-semibold">
                        Kredit
                      </th>
                      <th className="w-32 border-r border-white/15 px-2.5 py-1.5 text-right font-semibold">
                        Debit
                      </th>
                      <th className="w-32 border-r border-white/15 px-2.5 py-1.5 text-right font-semibold">
                        Kredit
                      </th>
                      <th className="w-32 border-r border-white/15 px-2.5 py-1.5 text-right font-semibold">
                        Debit
                      </th>
                      <th className="w-32 border-r border-white/15 px-2.5 py-1.5 text-right font-semibold">
                        Kredit
                      </th>
                      <th className="w-32 border-r border-white/15 bg-[#0d3e7a] px-2.5 py-1.5 text-right font-semibold dark:bg-[#1a3a63]">
                        Debit
                      </th>
                      <th className="w-32 border-r border-white/15 bg-[#0d3e7a] px-2.5 py-1.5 text-right font-semibold dark:bg-[#1a3a63]">
                        Kredit
                      </th>
                      <th className="w-32 border-r border-white/15 bg-[#128685] px-2.5 py-1.5 text-right font-semibold dark:bg-[#0e5f5e]">
                        Debit
                      </th>
                      <th className="w-32 border-r border-white/15 bg-[#128685] px-2.5 py-1.5 text-right font-semibold dark:bg-[#0e5f5e]">
                        Kredit
                      </th>
                      <th className="w-32 border-r border-white/15 px-2.5 py-1.5 text-right font-semibold">
                        Debit
                      </th>
                      <th className="w-32 px-2.5 py-1.5 text-right font-semibold">
                        Kredit
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-border/50 bg-background">
                    {filteredRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={14}
                          className="py-10 text-center text-sm text-muted-foreground"
                        >
                          Tidak ada akun yang cocok dengan filter.
                        </td>
                      </tr>
                    ) : (
                      filteredRows.map((row) => (
                        <tr key={row.id} className="group hover:bg-muted/35">
                          <td className="sticky left-0 z-10 border-r border-border/50 bg-background px-3 py-1.5 font-mono text-[11px] font-semibold text-[#092f60] group-hover:bg-muted/35 dark:text-[#6db8f7]">
                            {row.code}
                          </td>
                          <td className="sticky left-32 z-10 max-w-56 truncate border-r border-border/60 bg-background px-3 py-1.5 text-foreground shadow-[2px_0_4px_-2px_rgba(0,0,0,0.08)] group-hover:bg-muted/35">
                            {row.name}
                          </td>
                          <td className="border-r border-border/35 px-2.5 py-1.5 text-right font-mono tabular-nums">
                            {formatIdrOrDash(row.sa_debit)}
                          </td>
                          <td className="border-r border-border/50 px-2.5 py-1.5 text-right font-mono tabular-nums">
                            {formatIdrOrDash(row.sa_credit)}
                          </td>
                          <td className="border-r border-border/35 px-2.5 py-1.5 text-right font-mono tabular-nums">
                            {formatIdrOrDash(row.mutasi_debit)}
                          </td>
                          <td className="border-r border-border/50 px-2.5 py-1.5 text-right font-mono tabular-nums">
                            {formatIdrOrDash(row.mutasi_credit)}
                          </td>
                          <td className="border-r border-border/35 px-2.5 py-1.5 text-right font-mono tabular-nums text-muted-foreground">
                            {formatIdrOrDash(row.adj_debit)}
                          </td>
                          <td className="border-r border-border/50 px-2.5 py-1.5 text-right font-mono tabular-nums text-muted-foreground">
                            {formatIdrOrDash(row.adj_credit)}
                          </td>
                          <td className="border-r border-border/35 bg-[#092f60]/4 px-2.5 py-1.5 text-right font-mono font-medium tabular-nums dark:bg-[#3894e0]/8">
                            {formatIdrOrDash(row.ending_debit)}
                          </td>
                          <td className="border-r border-border/50 bg-[#092f60]/4 px-2.5 py-1.5 text-right font-mono font-medium tabular-nums dark:bg-[#3894e0]/8">
                            {formatIdrOrDash(row.ending_credit)}
                          </td>
                          <td className="border-r border-border/35 bg-[#159c9b]/5 px-2.5 py-1.5 text-right font-mono tabular-nums dark:bg-[#159c9b]/10">
                            {formatIdrOrDash(row.lr_debit)}
                          </td>
                          <td className="border-r border-border/50 bg-[#159c9b]/5 px-2.5 py-1.5 text-right font-mono tabular-nums dark:bg-[#159c9b]/10">
                            {formatIdrOrDash(row.lr_credit)}
                          </td>
                          <td className="border-r border-border/35 px-2.5 py-1.5 text-right font-mono tabular-nums">
                            {formatIdrOrDash(row.neraca_debit)}
                          </td>
                          <td className="px-2.5 py-1.5 text-right font-mono tabular-nums">
                            {formatIdrOrDash(row.neraca_credit)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>

                  <tfoot className="sticky bottom-0 z-20 border-t-2 border-[#092f60] text-xs font-bold shadow-inner dark:border-[#3894e0]">
                    {/* Row 1: SUBTOTAL */}
                    <tr className="bg-muted text-foreground">
                      <td
                        colSpan={2}
                        className="sticky left-0 z-30 border-r border-border bg-muted px-3 py-2"
                      >
                        SUBTOTAL ({report.displayed_count} akun)
                      </td>
                      <td className="border-r border-border/50 px-2.5 py-2 text-right font-mono tabular-nums">
                        {formatIdr(report.subtotals.sa_debit)}
                      </td>
                      <td className="border-r border-border px-2.5 py-2 text-right font-mono tabular-nums">
                        {formatIdr(report.subtotals.sa_credit)}
                      </td>
                      <td className="border-r border-border/50 px-2.5 py-2 text-right font-mono tabular-nums">
                        {formatIdr(report.subtotals.mutasi_debit)}
                      </td>
                      <td className="border-r border-border px-2.5 py-2 text-right font-mono tabular-nums">
                        {formatIdr(report.subtotals.mutasi_credit)}
                      </td>
                      <td className="border-r border-border/50 px-2.5 py-2 text-right font-mono tabular-nums">
                        {formatIdr(report.subtotals.adj_debit)}
                      </td>
                      <td className="border-r border-border px-2.5 py-2 text-right font-mono tabular-nums">
                        {formatIdr(report.subtotals.adj_credit)}
                      </td>
                      <td className="border-r border-border/50 px-2.5 py-2 text-right font-mono tabular-nums">
                        {formatIdr(report.subtotals.ending_debit)}
                      </td>
                      <td className="border-r border-border px-2.5 py-2 text-right font-mono tabular-nums">
                        {formatIdr(report.subtotals.ending_credit)}
                      </td>
                      <td className="border-r border-border/50 px-2.5 py-2 text-right font-mono tabular-nums">
                        {formatIdr(report.subtotals.lr_debit)}
                      </td>
                      <td className="border-r border-border px-2.5 py-2 text-right font-mono tabular-nums">
                        {formatIdr(report.subtotals.lr_credit)}
                      </td>
                      <td className="border-r border-border/50 px-2.5 py-2 text-right font-mono tabular-nums">
                        {formatIdr(report.subtotals.neraca_debit)}
                      </td>
                      <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                        {formatIdr(report.subtotals.neraca_credit)}
                      </td>
                    </tr>

                    {/* Row 2: LABA / RUGI BERSIH */}
                    <tr className="bg-[#159c9b]/15 text-[#0f7473] dark:bg-[#106d6c]/45 dark:text-[#b2f5f4]">
                      <td
                        colSpan={2}
                        className="sticky left-0 z-30 border-r border-border bg-[#dff4f4] px-3 py-2 dark:bg-[#123d42]"
                      >
                        {report.net_income_row.label.toUpperCase()}
                      </td>
                      <td colSpan={8} className="border-r border-border px-2.5 py-2 text-right text-[11px] font-medium opacity-80">
                        Penyeimbang Laba Rugi &amp; Neraca
                      </td>
                      <td className="border-r border-border/50 px-2.5 py-2 text-right font-mono tabular-nums">
                        {formatIdrOrDash(report.net_income_row.lr_debit)}
                      </td>
                      <td className="border-r border-border px-2.5 py-2 text-right font-mono tabular-nums">
                        {formatIdrOrDash(report.net_income_row.lr_credit)}
                      </td>
                      <td className="border-r border-border/50 px-2.5 py-2 text-right font-mono tabular-nums">
                        {formatIdrOrDash(report.net_income_row.neraca_debit)}
                      </td>
                      <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                        {formatIdrOrDash(report.net_income_row.neraca_credit)}
                      </td>
                    </tr>

                    {/* Row 3: GRAND TOTAL */}
                    <tr className="bg-[#092f60] text-white dark:bg-[#132944]">
                      <td
                        colSpan={2}
                        className="sticky left-0 z-30 border-r border-white/20 bg-[#092f60] px-3 py-2 dark:bg-[#132944]"
                      >
                        GRAND TOTAL
                      </td>
                      <td colSpan={8} className="border-r border-white/20" />
                      <td className="border-r border-white/20 px-2.5 py-2 text-right font-mono tabular-nums">
                        {formatIdr(report.grand_totals.lr_debit)}
                      </td>
                      <td className="border-r border-white/20 px-2.5 py-2 text-right font-mono tabular-nums">
                        {formatIdr(report.grand_totals.lr_credit)}
                      </td>
                      <td className="border-r border-white/20 px-2.5 py-2 text-right font-mono tabular-nums">
                        {formatIdr(report.grand_totals.neraca_debit)}
                      </td>
                      <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                        {formatIdr(report.grand_totals.neraca_credit)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </Card>
          </>
        )}
      </div>
    </AppLayout>
  )
}
