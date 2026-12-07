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

interface TrialBalanceRow {
  id: number
  code: string
  name: string
  normal_balance: string
  groups: "neraca" | "laba-rugi"
  journal_type_label: string
  is_contra: boolean
  bb_debit: string
  bb_credit: string
  bb_signed: string
  mutasi_debit: string
  mutasi_credit: string
  adj_debit: string
  adj_credit: string
  total_mutasi_debit: string
  total_mutasi_credit: string
  ending_debit: string
  ending_credit: string
  ending_signed: string
}

interface TrialBalanceReport {
  as_of: string
  include_draft: boolean
  only_active: boolean
  total_level5_count: number
  displayed_count: number
  rows: TrialBalanceRow[]
  totals: {
    bb_debit: string
    bb_credit: string
    bb_signed: string
    mutasi_debit: string
    mutasi_credit: string
    adj_debit: string
    adj_credit: string
    total_mutasi_debit: string
    total_mutasi_credit: string
    ending_debit: string
    ending_credit: string
    ending_signed: string
    ending_difference: string
    is_balanced: boolean
  }
  diagnostics: NeracaDiagnostics
}

interface TrialBalancePageProps {
  companies: NeracaCompanyOption[]
  activeCompanyId: number | null
  latestJournalDate: string | null
  filters: {
    as_of: string
    include_draft: boolean
    only_active: boolean
  }
  report: TrialBalanceReport | null
}

export default function TrialBalancePage({
  companies,
  activeCompanyId,
  latestJournalDate,
  filters,
  report,
}: TrialBalancePageProps) {
  const [asOf, setAsOf] = React.useState(filters.as_of)
  const [includeDraft, setIncludeDraft] = React.useState(filters.include_draft)
  const [onlyActive, setOnlyActive] = React.useState(filters.only_active)
  const [searchTerm, setSearchTerm] = React.useState("")
  const [groupFilter, setGroupFilter] = React.useState<
    "all" | "neraca" | "laba-rugi"
  >("all")

  React.useEffect(() => {
    setAsOf(filters.as_of)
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
      as_of: asOf,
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
    router.get("/accounting/reports/trial-balance", query, {
      preserveState: true,
      preserveScroll: true,
      replace: true,
    })
  }

  const handleSwitchCompany = (companyId: number) => {
    router.get(
      "/accounting/reports/trial-balance",
      {
        company_id: companyId,
        include_draft: includeDraft ? "1" : undefined,
        only_active: onlyActive ? "1" : "0",
      },
      { preserveState: false }
    )
  }

  const filteredRows = React.useMemo(() => {
    if (!report) return []
    const q = searchTerm.trim().toLowerCase()
    return report.rows.filter((row) => {
      if (groupFilter !== "all" && row.groups !== groupFilter) return false
      if (!q) return true
      return (
        row.code.toLowerCase().includes(q) ||
        row.name.toLowerCase().includes(q) ||
        row.journal_type_label.toLowerCase().includes(q)
      )
    })
  }, [report, searchTerm, groupFilter])

  const exportHref = React.useMemo(() => {
    const params = new URLSearchParams()
    if (activeCompanyId) params.set("company_id", String(activeCompanyId))
    if (asOf) params.set("as_of", asOf)
    if (includeDraft) params.set("include_draft", "1")
    params.set("only_active", onlyActive ? "1" : "0")
    return `/accounting/reports/trial-balance/export?${params.toString()}`
  }, [activeCompanyId, asOf, includeDraft, onlyActive])

  return (
    <AppLayout title="Neraca Saldo (Trial Balance)">
      <div className="space-y-4">
        <NeracaHeaderBar
          activeTab="trial-balance"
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
                visitWithParams({ as_of: asOf })
              }}
              className="flex flex-wrap items-end justify-between gap-3"
            >
              <div className="flex flex-wrap items-end gap-2.5">
                <div className="space-y-1">
                  <label
                    htmlFor="tb-as-of"
                    className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
                  >
                    Per Tanggal
                  </label>
                  <Input
                    id="tb-as-of"
                    type="date"
                    value={asOf}
                    onChange={(e) => setAsOf(e.target.value)}
                    className="h-9 w-40 bg-background font-mono text-xs"
                  />
                </div>

                <Button type="submit" size="sm" className="h-9">
                  Tampilkan
                </Button>

                {latestJournalDate && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-9 text-xs"
                    onClick={() => {
                      setAsOf(latestJournalDate)
                      visitWithParams({ as_of: latestJournalDate })
                    }}
                  >
                    Data Terakhir ({formatDateId(latestJournalDate)})
                  </Button>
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
                    aria-label="Cari akun di neraca saldo"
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
              Pilih entitas PT untuk menampilkan Neraca Saldo.
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Summary Strip */}
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-xl border border-border/80 bg-card p-3.5">
                <div className="text-xs font-medium text-muted-foreground">
                  Saldo Awal (Debet / Kredit)
                </div>
                <div className="mt-1 font-mono text-sm font-bold tabular-nums text-foreground">
                  D: {formatIdr(report.totals.bb_debit)}
                </div>
                <div className="font-mono text-xs tabular-nums text-muted-foreground">
                  K: {formatIdr(report.totals.bb_credit)}
                </div>
              </div>

              <div className="rounded-xl border border-border/80 bg-card p-3.5">
                <div className="text-xs font-medium text-muted-foreground">
                  Total Mutasi + Penyesuaian
                </div>
                <div className="mt-1 font-mono text-sm font-bold tabular-nums text-foreground">
                  D: {formatIdr(report.totals.total_mutasi_debit)}
                </div>
                <div className="font-mono text-xs tabular-nums text-muted-foreground">
                  K: {formatIdr(report.totals.total_mutasi_credit)}
                </div>
              </div>

              <div className="rounded-xl border border-border/80 bg-card p-3.5">
                <div className="text-xs font-medium text-muted-foreground">
                  Saldo Akhir (Debet vs Kredit)
                </div>
                <div className="mt-1 font-mono text-sm font-bold tabular-nums text-[#092f60] dark:text-[#edf5ff]">
                  D: {formatIdr(report.totals.ending_debit)}
                </div>
                <div className="font-mono text-xs tabular-nums text-muted-foreground">
                  K: {formatIdr(report.totals.ending_credit)}
                </div>
              </div>

              <div
                className={`rounded-xl border p-3.5 ${
                  report.totals.is_balanced
                    ? "border-[#159c9b]/40 bg-[#159c9b]/10 dark:bg-[#159c9b]/15"
                    : "border-amber-500/50 bg-amber-50/75 dark:bg-amber-950/25"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-muted-foreground">
                    Status Neraca Saldo
                  </span>
                  {report.totals.is_balanced ? (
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
                    report.totals.is_balanced
                      ? "text-[#0f7473] dark:text-[#4dd0cf]"
                      : "text-amber-800 dark:text-amber-300"
                  }`}
                >
                  Rp {formatIdr(report.totals.ending_difference)}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {filteredRows.length.toLocaleString("id-ID")} dari{" "}
                  {report.total_level5_count.toLocaleString("id-ID")} akun Lv 5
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

            {/* Main Table */}
            <Card className="overflow-hidden border-border/80">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 px-4 py-2.5 text-xs">
                <span className="font-semibold text-[#092f60] dark:text-[#edf5ff]">
                  Neraca Saldo — {activeCompany?.name} (Per{" "}
                  {formatDateId(report.as_of)})
                </span>
                <span className="text-muted-foreground">
                  Menampilkan {filteredRows.length.toLocaleString("id-ID")} akun
                </span>
              </div>

              <div className="max-h-[68vh] overflow-auto">
                <table className="w-full border-collapse text-xs">
                  <thead className="sticky top-0 z-10 bg-[#092f60] text-white dark:bg-[#132944]">
                    <tr>
                      <th className="w-32 border-r border-white/15 px-3 py-2.5 text-left font-semibold">
                        Kode Akun
                      </th>
                      <th className="min-w-[230px] border-r border-white/15 px-3 py-2.5 text-left font-semibold">
                        Nama Akun
                      </th>
                      <th className="w-12 border-r border-white/15 px-2 py-2.5 text-center font-semibold">
                        NS
                      </th>
                      <th className="w-36 border-r border-white/15 px-3 py-2.5 text-right font-semibold">
                        Saldo Awal (D-K)
                      </th>
                      <th className="w-36 border-r border-white/15 px-3 py-2.5 text-right font-semibold">
                        Mutasi Debit
                      </th>
                      <th className="w-36 border-r border-white/15 px-3 py-2.5 text-right font-semibold">
                        Mutasi Kredit
                      </th>
                      <th className="w-36 border-r border-white/15 px-3 py-2.5 text-right font-semibold">
                        Penyesuaian D
                      </th>
                      <th className="w-36 border-r border-white/15 px-3 py-2.5 text-right font-semibold">
                        Penyesuaian K
                      </th>
                      <th className="w-36 border-r border-white/15 px-3 py-2.5 text-right font-semibold">
                        Saldo Akhir Debit
                      </th>
                      <th className="w-36 px-3 py-2.5 text-right font-semibold">
                        Saldo Akhir Kredit
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-border/50 bg-background">
                    {filteredRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={10}
                          className="py-10 text-center text-sm text-muted-foreground"
                        >
                          Tidak ada akun yang cocok dengan filter.
                        </td>
                      </tr>
                    ) : (
                      filteredRows.map((row) => {
                        const bbNum = parseDecimal(row.bb_signed)
                        return (
                          <tr key={row.id} className="hover:bg-muted/35">
                            <td className="border-r border-border/40 px-3 py-1.5 font-mono text-[11px] font-semibold text-[#092f60] dark:text-[#6db8f7]">
                              {row.code}
                            </td>
                            <td className="border-r border-border/40 px-3 py-1.5 text-foreground">
                              <div className="flex items-center gap-1.5">
                                <span>{row.name}</span>
                                {row.is_contra && (
                                  <Badge
                                    variant="outline"
                                    className="h-4 border-rose-400/60 px-1 text-[10px] text-rose-700 dark:text-rose-300"
                                  >
                                    Kontra
                                  </Badge>
                                )}
                              </div>
                            </td>
                            <td className="border-r border-border/40 px-2 py-1.5 text-center font-mono text-[11px] text-muted-foreground">
                              {row.normal_balance === "debet" ? "D" : "K"}
                            </td>
                            <td
                              className={`border-r border-border/40 px-3 py-1.5 text-right font-mono tabular-nums ${
                                bbNum < 0
                                  ? "text-rose-700 dark:text-rose-400"
                                  : "text-foreground"
                              }`}
                            >
                              {formatIdrOrDash(row.bb_signed)}
                            </td>
                            <td className="border-r border-border/40 px-3 py-1.5 text-right font-mono tabular-nums">
                              {formatIdrOrDash(row.mutasi_debit)}
                            </td>
                            <td className="border-r border-border/40 px-3 py-1.5 text-right font-mono tabular-nums">
                              {formatIdrOrDash(row.mutasi_credit)}
                            </td>
                            <td className="border-r border-border/40 px-3 py-1.5 text-right font-mono tabular-nums text-muted-foreground">
                              {formatIdrOrDash(row.adj_debit)}
                            </td>
                            <td className="border-r border-border/40 px-3 py-1.5 text-right font-mono tabular-nums text-muted-foreground">
                              {formatIdrOrDash(row.adj_credit)}
                            </td>
                            <td className="border-r border-border/40 bg-[#092f60]/4 px-3 py-1.5 text-right font-mono font-semibold tabular-nums dark:bg-[#3894e0]/8">
                              {formatIdrOrDash(row.ending_debit)}
                            </td>
                            <td className="bg-[#159c9b]/5 px-3 py-1.5 text-right font-mono font-semibold tabular-nums dark:bg-[#159c9b]/10">
                              {formatIdrOrDash(row.ending_credit)}
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>

                  <tfoot className="sticky bottom-0 z-10 border-t-2 border-[#092f60] bg-muted font-bold text-foreground shadow-inner dark:border-[#3894e0]">
                    <tr>
                      <td colSpan={3} className="border-r border-border px-3 py-2.5">
                        TOTAL KESELURUHAN ({report.displayed_count} akun)
                      </td>
                      <td className="border-r border-border px-3 py-2.5 text-right font-mono tabular-nums">
                        {formatIdr(report.totals.bb_signed)}
                      </td>
                      <td className="border-r border-border px-3 py-2.5 text-right font-mono tabular-nums">
                        {formatIdr(report.totals.mutasi_debit)}
                      </td>
                      <td className="border-r border-border px-3 py-2.5 text-right font-mono tabular-nums">
                        {formatIdr(report.totals.mutasi_credit)}
                      </td>
                      <td className="border-r border-border px-3 py-2.5 text-right font-mono tabular-nums">
                        {formatIdr(report.totals.adj_debit)}
                      </td>
                      <td className="border-r border-border px-3 py-2.5 text-right font-mono tabular-nums">
                        {formatIdr(report.totals.adj_credit)}
                      </td>
                      <td className="border-r border-border bg-[#092f60]/12 px-3 py-2.5 text-right font-mono tabular-nums text-[#092f60] dark:text-[#edf5ff]">
                        {formatIdr(report.totals.ending_debit)}
                      </td>
                      <td className="bg-[#159c9b]/15 px-3 py-2.5 text-right font-mono tabular-nums text-[#0f7473] dark:text-[#7ee2e1]">
                        {formatIdr(report.totals.ending_credit)}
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
