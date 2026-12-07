import * as React from "react"
import { router } from "@inertiajs/react"
import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  ChevronDownIcon,
  ChevronRightIcon,
  ChevronsDownUpIcon,
  ChevronsUpDownIcon,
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
import { Input } from "@/components/ui/input"
import { AppLayout } from "@/layouts/app-layout"
import {
  formatDateId,
  formatIdr,
  formatPercent,
  parseDecimal,
} from "@/lib/accounting-format"

interface BalanceSheetAccountRow {
  id: number
  code: string
  name: string
  journal_type: string
  normal_balance: string
  is_contra: boolean
  beginning_balance: string
  mutation: string
  amount: string
  percent: number
}

interface BalanceSheetGroup {
  key: string
  parent_id: number
  code: string
  name: string
  journal_type: string
  journal_type_label: string
  subtotal: string
  percent: number
  accounts: BalanceSheetAccountRow[]
}

interface BalanceSheetSection {
  groups: BalanceSheetGroup[]
  total: string
  percent: number
}

interface BalanceSheetReport {
  as_of: string
  year_start: string
  include_draft: boolean
  aktiva: {
    aset_lancar: BalanceSheetSection
    aset_tidak_lancar: BalanceSheetSection
    total: string
  }
  pasiva: {
    kewajiban_lancar: BalanceSheetSection
    kewajiban_tidak_lancar: BalanceSheetSection
    total_kewajiban: string
    ekuitas: {
      groups: BalanceSheetGroup[]
      total_coa: string
      laba_rugi_tahun_lalu: string
      laba_rugi_tahun_lalu_percent: number
      laba_rugi_berjalan: string
      laba_rugi_berjalan_percent: number
      total: string
      percent: number
    }
    total: string
  }
  pl_breakdown: {
    pendapatan: string
    retur_pendapatan: string
    potongan_pendapatan: string
    pendapatan_bersih: string
    beban_pokok_pendapatan: string
    laba_kotor: string
    beban_pendapatan: string
    beban_administrasi_umum: string
    laba_operasional: string
    pendapatan_non_operasional: string
    beban_non_operasional: string
    laba_rugi_berjalan: string
  }
  summary: {
    total_aktiva: string
    total_kewajiban: string
    total_ekuitas: string
    total_pasiva: string
    difference: string
    is_balanced: boolean
  }
  diagnostics: NeracaDiagnostics
}

interface BalanceSheetPageProps {
  companies: NeracaCompanyOption[]
  activeCompanyId: number | null
  latestJournalDate: string | null
  filters: {
    as_of: string
    global: boolean
    include_draft: boolean
  }
  report: BalanceSheetReport | null
}

function getLastMonthEndIso(): string {
  const now = new Date()
  const d = new Date(now.getFullYear(), now.getMonth(), 0)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

function getTodayIso(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, "0")
  const day = String(now.getDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

export default function BalanceSheetPage({
  companies,
  activeCompanyId,
  latestJournalDate,
  filters,
  report,
}: BalanceSheetPageProps) {
  const [asOf, setAsOf] = React.useState(filters.as_of)
  const [isGlobal, setIsGlobal] = React.useState(filters.global)
  const [includeDraft, setIncludeDraft] = React.useState(filters.include_draft)
  const [searchTerm, setSearchTerm] = React.useState("")
  const [collapsedGroups, setCollapsedGroups] = React.useState<
    Record<string, boolean>
  >({})
  const [showPlBreakdown, setShowPlBreakdown] = React.useState(false)

  React.useEffect(() => {
    setAsOf(filters.as_of)
    setIsGlobal(filters.global)
    setIncludeDraft(filters.include_draft)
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
      global: isGlobal ? "1" : "",
      include_draft: includeDraft ? "1" : "",
      ...overrides,
    }
    const query: Record<string, string> = {}
    for (const [k, v] of Object.entries(merged)) {
      if (v !== undefined && v !== "" && v !== false) {
        query[k] = String(v)
      }
    }
    router.get("/accounting/reports/balance-sheet", query, {
      preserveState: true,
      preserveScroll: true,
      replace: true,
    })
  }

  const handleSwitchCompany = (companyId: number) => {
    router.get(
      "/accounting/reports/balance-sheet",
      {
        company_id: companyId,
        global: isGlobal ? "1" : undefined,
        include_draft: includeDraft ? "1" : undefined,
      },
      { preserveState: false }
    )
  }

  const allGroupKeys = React.useMemo(() => {
    if (!report) return []
    return [
      ...report.aktiva.aset_lancar.groups,
      ...report.aktiva.aset_tidak_lancar.groups,
      ...report.pasiva.kewajiban_lancar.groups,
      ...report.pasiva.kewajiban_tidak_lancar.groups,
      ...report.pasiva.ekuitas.groups,
    ].map((g) => g.key)
  }, [report])

  const expandAllGroups = () => setCollapsedGroups({})

  const collapseAllGroups = () => {
    const next: Record<string, boolean> = {}
    for (const key of allGroupKeys) {
      next[key] = true
    }
    setCollapsedGroups(next)
  }

  const toggleGroup = (key: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  const normalizedQuery = searchTerm.trim().toLowerCase()

  const filterGroups = React.useCallback(
    (groups: BalanceSheetGroup[]): BalanceSheetGroup[] => {
      if (!normalizedQuery) return groups
      return groups
        .map((group) => {
          const groupMatches =
            group.code.toLowerCase().includes(normalizedQuery) ||
            group.name.toLowerCase().includes(normalizedQuery)
          if (groupMatches) return group
          const matchedAccounts = group.accounts.filter(
            (acc) =>
              acc.code.toLowerCase().includes(normalizedQuery) ||
              acc.name.toLowerCase().includes(normalizedQuery)
          )
          if (matchedAccounts.length === 0) return null
          return { ...group, accounts: matchedAccounts }
        })
        .filter((g): g is BalanceSheetGroup => g !== null)
    },
    [normalizedQuery]
  )

  const exportHref = React.useMemo(() => {
    const params = new URLSearchParams()
    if (activeCompanyId) params.set("company_id", String(activeCompanyId))
    if (asOf) params.set("as_of", asOf)
    if (isGlobal) params.set("global", "1")
    if (includeDraft) params.set("include_draft", "1")
    return `/accounting/reports/balance-sheet/export?${params.toString()}`
  }, [activeCompanyId, asOf, isGlobal, includeDraft])

  const renderGroupBlock = (
    title: string,
    groups: BalanceSheetGroup[],
    sectionTotal: string,
    sectionPercent: number,
    accentClass: string
  ) => {
    const visibleGroups = filterGroups(groups)

    return (
      <div className="space-y-1.5">
        <div
          className={`flex items-center justify-between rounded-md px-3 py-1.5 text-xs font-bold uppercase tracking-wide ${accentClass}`}
        >
          <span>{title}</span>
          <span className="font-mono tabular-nums">
            {formatPercent(sectionPercent)}
          </span>
        </div>

        {visibleGroups.length === 0 ? (
          <div className="px-3 py-2 text-xs italic text-muted-foreground">
            Tidak ada akun bersaldo pada kelompok ini.
          </div>
        ) : (
          <div className="divide-y divide-border/50 rounded-lg border border-border/70">
            {visibleGroups.map((group) => {
              const isCollapsed =
                isGlobal || (Boolean(collapsedGroups[group.key]) && !normalizedQuery)
              const subtotalNum = parseDecimal(group.subtotal)

              return (
                <div key={group.key}>
                  <button
                    type="button"
                    onClick={() => {
                      if (!isGlobal) toggleGroup(group.key)
                    }}
                    className={`flex w-full items-center justify-between gap-2 bg-muted/35 px-3 py-2 text-left text-xs font-semibold transition-colors ${
                      !isGlobal ? "hover:bg-muted/65" : "cursor-default"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      {!isGlobal &&
                        (isCollapsed ? (
                          <ChevronRightIcon
                            aria-hidden="true"
                            className="size-3.5 shrink-0 text-muted-foreground"
                          />
                        ) : (
                          <ChevronDownIcon
                            aria-hidden="true"
                            className="size-3.5 shrink-0 text-muted-foreground"
                          />
                        ))}
                      <span className="truncate text-[#092f60] dark:text-[#9bc9f6]">
                        {group.name}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] font-normal text-muted-foreground">
                        ({group.accounts.length})
                      </span>
                    </span>

                    <span className="flex shrink-0 items-center gap-3 font-mono tabular-nums">
                      <span
                        className={
                          subtotalNum < 0
                            ? "text-rose-700 dark:text-rose-400"
                            : "text-foreground"
                        }
                      >
                        {formatIdr(group.subtotal)}
                      </span>
                      <span className="w-14 text-right text-[11px] text-muted-foreground">
                        {formatPercent(group.percent)}
                      </span>
                    </span>
                  </button>

                  {!isCollapsed && (
                    <div className="divide-y divide-border/35 bg-background">
                      {group.accounts.map((acc) => {
                        const amtNum = parseDecimal(acc.amount)
                        return (
                          <div
                            key={acc.id}
                            className="flex items-center justify-between gap-2 py-1.5 pr-3 pl-7 text-xs hover:bg-muted/25"
                          >
                            <div className="flex min-w-0 items-center gap-1.5">
                              <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                                {acc.code}
                              </span>
                              <span className="truncate text-foreground">
                                {acc.name}
                              </span>
                              {acc.is_contra && (
                                <Badge
                                  variant="outline"
                                  className="h-4 shrink-0 border-rose-400/60 px-1 text-[10px] text-rose-700 dark:text-rose-300"
                                >
                                  Kontra
                                </Badge>
                              )}
                            </div>

                            <div className="flex shrink-0 items-center gap-3 font-mono tabular-nums">
                              <span
                                className={
                                  amtNum < 0
                                    ? "text-rose-700 dark:text-rose-400"
                                    : "text-foreground"
                                }
                              >
                                {formatIdr(acc.amount)}
                              </span>
                              <span className="w-14 text-right text-[11px] text-muted-foreground">
                                {formatPercent(acc.percent)}
                              </span>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}

        <div className="flex items-center justify-between rounded-md bg-muted/55 px-3 py-1.5 text-xs font-bold">
          <span>Total {title}</span>
          <span className="flex items-center gap-3 font-mono tabular-nums">
            <span>{formatIdr(sectionTotal)}</span>
            <span className="w-14 text-right text-[11px] text-muted-foreground">
              {formatPercent(sectionPercent)}
            </span>
          </span>
        </div>
      </div>
    )
  }

  return (
    <AppLayout title="Laporan Neraca (%)">
      <div className="space-y-4">
        <NeracaHeaderBar
          activeTab="balance-sheet"
          companies={companies}
          activeCompanyId={activeCompanyId}
          latestJournalDate={latestJournalDate}
          onSwitchCompany={handleSwitchCompany}
        />

        {/* Filter & Action Toolbar */}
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
                    htmlFor="bs-as-of"
                    className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
                  >
                    Per Tanggal
                  </label>
                  <Input
                    id="bs-as-of"
                    type="date"
                    value={asOf}
                    onChange={(e) => setAsOf(e.target.value)}
                    className="h-9 w-40 bg-background font-mono text-xs"
                  />
                </div>

                <Button type="submit" size="sm" className="h-9">
                  Tampilkan
                </Button>

                <div className="flex flex-wrap items-center gap-1">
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
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-9 text-xs"
                    onClick={() => {
                      const d = getLastMonthEndIso()
                      setAsOf(d)
                      visitWithParams({ as_of: d })
                    }}
                  >
                    Akhir Bulan Lalu
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-9 text-xs"
                    onClick={() => {
                      const d = getTodayIso()
                      setAsOf(d)
                      visitWithParams({ as_of: d })
                    }}
                  >
                    Hari Ini
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setIsGlobal(false)
                      visitWithParams({ global: "" })
                    }}
                    className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                      !isGlobal
                        ? "bg-background text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Detail (Lv 5)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsGlobal(true)
                      visitWithParams({ global: "1" })
                    }}
                    className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                      isGlobal
                        ? "bg-background text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Global (Lv 4)
                  </button>
                </div>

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

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2.5">
              <div className="relative w-full max-w-sm">
                <SearchIcon
                  aria-hidden="true"
                  className="pointer-events-none absolute top-2.5 left-2.5 size-3.5 text-muted-foreground"
                />
                <Input
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Cari kode atau nama akun di neraca..."
                  aria-label="Cari akun di neraca"
                  className="h-8 bg-background pl-8 text-xs"
                />
              </div>

              {!isGlobal && (
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs"
                    onClick={expandAllGroups}
                  >
                    <ChevronsUpDownIcon aria-hidden="true" className="mr-1 size-3.5" />
                    Buka Semua
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs"
                    onClick={collapseAllGroups}
                  >
                    <ChevronsDownUpIcon aria-hidden="true" className="mr-1 size-3.5" />
                    Tutup Semua
                  </Button>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {!report ? (
          <Card className="border-border/80">
            <CardContent className="py-12 text-center text-sm text-muted-foreground">
              Pilih entitas PT untuk menampilkan Laporan Neraca.
            </CardContent>
          </Card>
        ) : (
          <>
            {/* 4-Card KPI Balance Strip */}
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-xl border border-border/80 bg-card p-4">
                <div className="text-xs font-medium text-muted-foreground">
                  Total Aktiva (Aset)
                </div>
                <div className="mt-1 font-mono text-lg font-bold tabular-nums text-[#092f60] dark:text-[#edf5ff]">
                  Rp {formatIdr(report.summary.total_aktiva)}
                </div>
                <div className="mt-0.5 text-[11px] text-muted-foreground">
                  Lancar {formatPercent(report.aktiva.aset_lancar.percent)} • Tidak
                  Lancar {formatPercent(report.aktiva.aset_tidak_lancar.percent)}
                </div>
              </div>

              <div className="rounded-xl border border-border/80 bg-card p-4">
                <div className="text-xs font-medium text-muted-foreground">
                  Total Kewajiban (Liabilitas)
                </div>
                <div className="mt-1 font-mono text-lg font-bold tabular-nums text-foreground">
                  Rp {formatIdr(report.summary.total_kewajiban)}
                </div>
                <div className="mt-0.5 text-[11px] text-muted-foreground">
                  Lancar {formatPercent(report.pasiva.kewajiban_lancar.percent)} •
                  Tidak Lancar{" "}
                  {formatPercent(report.pasiva.kewajiban_tidak_lancar.percent)}
                </div>
              </div>

              <div className="rounded-xl border border-border/80 bg-card p-4">
                <div className="text-xs font-medium text-muted-foreground">
                  Total Ekuitas (Modal + L/R Berjalan)
                </div>
                <div className="mt-1 font-mono text-lg font-bold tabular-nums text-foreground">
                  Rp {formatIdr(report.summary.total_ekuitas)}
                </div>
                <div className="mt-0.5 text-[11px] text-muted-foreground">
                  L/R YTD: Rp{" "}
                  <span className="font-mono font-semibold text-foreground">
                    {formatIdr(report.pasiva.ekuitas.laba_rugi_berjalan)}
                  </span>
                </div>
              </div>

              <div
                className={`rounded-xl border p-4 ${
                  report.summary.is_balanced
                    ? "border-[#159c9b]/40 bg-[#159c9b]/10 dark:bg-[#159c9b]/15"
                    : "border-amber-500/50 bg-amber-50/75 dark:bg-amber-950/25"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-muted-foreground">
                    Keseimbangan (Aktiva - Pasiva)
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
                  className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                    report.summary.is_balanced
                      ? "text-[#0f7473] dark:text-[#4dd0cf]"
                      : "text-amber-800 dark:text-amber-300"
                  }`}
                >
                  Rp {formatIdr(report.summary.difference)}
                </div>
                <div className="mt-0.5 text-[11px] text-muted-foreground">
                  {activeCompany?.name} • Per {formatDateId(report.as_of)}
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

            {/* 2-Column Side-by-Side Neraca: Kiri = ASET, Kanan = KEWAJIBAN & EKUITAS */}
            <div className="grid gap-4 xl:grid-cols-2">
              {/* LEFT: AKTIVA / ASET */}
              <Card className="flex flex-col border-border/80">
                <div className="flex items-center justify-between rounded-t-xl bg-[#092f60] px-4 py-2.5 text-white dark:bg-[#132944]">
                  <div>
                    <h2 className="text-sm font-bold tracking-wide">
                      AKTIVA (ASET)
                    </h2>
                    <p className="text-[11px] text-white/75">
                      Komposisi terhadap Total Aktiva
                    </p>
                  </div>
                  <div className="text-right font-mono text-sm font-bold tabular-nums">
                    Rp {formatIdr(report.aktiva.total)}
                  </div>
                </div>

                <CardContent className="flex-1 space-y-5 pt-4">
                  {renderGroupBlock(
                    "Aset Lancar",
                    report.aktiva.aset_lancar.groups,
                    report.aktiva.aset_lancar.total,
                    report.aktiva.aset_lancar.percent,
                    "bg-[#092f60]/10 text-[#092f60] dark:bg-[#3894e0]/20 dark:text-[#9bc9f6]"
                  )}

                  {renderGroupBlock(
                    "Aset Tidak Lancar",
                    report.aktiva.aset_tidak_lancar.groups,
                    report.aktiva.aset_tidak_lancar.total,
                    report.aktiva.aset_tidak_lancar.percent,
                    "bg-[#092f60]/10 text-[#092f60] dark:bg-[#3894e0]/20 dark:text-[#9bc9f6]"
                  )}
                </CardContent>

                <div className="flex items-center justify-between rounded-b-xl border-t border-border/80 bg-[#092f60]/8 px-4 py-3 text-sm font-bold text-[#092f60] dark:bg-[#132944]/70 dark:text-[#edf5ff]">
                  <span>TOTAL AKTIVA</span>
                  <span className="flex items-center gap-3 font-mono tabular-nums">
                    <span>Rp {formatIdr(report.aktiva.total)}</span>
                    <span className="w-14 text-right text-xs">100,00%</span>
                  </span>
                </div>
              </Card>

              {/* RIGHT: PASIVA / KEWAJIBAN & EKUITAS */}
              <Card className="flex flex-col border-border/80">
                <div className="flex items-center justify-between rounded-t-xl bg-[#159c9b] px-4 py-2.5 text-white dark:bg-[#106d6c]">
                  <div>
                    <h2 className="text-sm font-bold tracking-wide">
                      PASIVA (KEWAJIBAN & EKUITAS)
                    </h2>
                    <p className="text-[11px] text-white/80">
                      Komposisi terhadap Total Pasiva
                    </p>
                  </div>
                  <div className="text-right font-mono text-sm font-bold tabular-nums">
                    Rp {formatIdr(report.pasiva.total)}
                  </div>
                </div>

                <CardContent className="flex-1 space-y-5 pt-4">
                  {renderGroupBlock(
                    "Kewajiban Lancar",
                    report.pasiva.kewajiban_lancar.groups,
                    report.pasiva.kewajiban_lancar.total,
                    report.pasiva.kewajiban_lancar.percent,
                    "bg-[#159c9b]/12 text-[#0f7473] dark:bg-[#159c9b]/20 dark:text-[#7ee2e1]"
                  )}

                  {renderGroupBlock(
                    "Kewajiban Tidak Lancar",
                    report.pasiva.kewajiban_tidak_lancar.groups,
                    report.pasiva.kewajiban_tidak_lancar.total,
                    report.pasiva.kewajiban_tidak_lancar.percent,
                    "bg-[#159c9b]/12 text-[#0f7473] dark:bg-[#159c9b]/20 dark:text-[#7ee2e1]"
                  )}

                  {/* Ekuitas + L/R Tahun Lalu + L/R Berjalan (expandable 8-line breakdown) */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between rounded-md bg-[#159c9b]/12 px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-[#0f7473] dark:bg-[#159c9b]/20 dark:text-[#7ee2e1]">
                      <span>Ekuitas</span>
                      <span className="font-mono tabular-nums">
                        {formatPercent(report.pasiva.ekuitas.percent)}
                      </span>
                    </div>

                    <div className="divide-y divide-border/50 rounded-lg border border-border/70">
                      {filterGroups(report.pasiva.ekuitas.groups).map((group) => {
                        const isCollapsed =
                          isGlobal ||
                          (Boolean(collapsedGroups[group.key]) && !normalizedQuery)
                        return (
                          <div key={group.key}>
                            <button
                              type="button"
                              onClick={() => {
                                if (!isGlobal) toggleGroup(group.key)
                              }}
                              className={`flex w-full items-center justify-between gap-2 bg-muted/35 px-3 py-2 text-left text-xs font-semibold ${
                                !isGlobal ? "hover:bg-muted/65" : "cursor-default"
                              }`}
                            >
                              <span className="flex min-w-0 items-center gap-1.5">
                                {!isGlobal &&
                                  (isCollapsed ? (
                                    <ChevronRightIcon
                                      aria-hidden="true"
                                      className="size-3.5 shrink-0 text-muted-foreground"
                                    />
                                  ) : (
                                    <ChevronDownIcon
                                      aria-hidden="true"
                                      className="size-3.5 shrink-0 text-muted-foreground"
                                    />
                                  ))}
                                <span className="truncate text-[#092f60] dark:text-[#9bc9f6]">
                                  {group.name}
                                </span>
                                <span className="shrink-0 font-mono text-[10px] font-normal text-muted-foreground">
                                  ({group.accounts.length})
                                </span>
                              </span>
                              <span className="flex shrink-0 items-center gap-3 font-mono tabular-nums">
                                <span>{formatIdr(group.subtotal)}</span>
                                <span className="w-14 text-right text-[11px] text-muted-foreground">
                                  {formatPercent(group.percent)}
                                </span>
                              </span>
                            </button>

                            {!isCollapsed && (
                              <div className="divide-y divide-border/35 bg-background">
                                {group.accounts.map((acc) => {
                                  const amtNum = parseDecimal(acc.amount)
                                  return (
                                    <div
                                      key={acc.id}
                                      className="flex items-center justify-between gap-2 py-1.5 pr-3 pl-7 text-xs hover:bg-muted/25"
                                    >
                                      <div className="flex min-w-0 items-center gap-1.5">
                                        <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                                          {acc.code}
                                        </span>
                                        <span className="truncate text-foreground">
                                          {acc.name}
                                        </span>
                                      </div>
                                      <div className="flex shrink-0 items-center gap-3 font-mono tabular-nums">
                                        <span
                                          className={
                                            amtNum < 0
                                              ? "text-rose-700 dark:text-rose-400"
                                              : "text-foreground"
                                          }
                                        >
                                          {formatIdr(acc.amount)}
                                        </span>
                                        <span className="w-14 text-right text-[11px] text-muted-foreground">
                                          {formatPercent(acc.percent)}
                                        </span>
                                      </div>
                                    </div>
                                  )
                                })}
                              </div>
                            )}
                          </div>
                        )
                      })}

                      {/* L/R Tahun Lalu Belum Ditutup (hanya muncul jika != 0) */}
                      {Math.abs(
                        parseDecimal(report.pasiva.ekuitas.laba_rugi_tahun_lalu)
                      ) > 0 && (
                        <div className="flex items-center justify-between gap-2 bg-amber-50/60 px-3 py-2 text-xs font-semibold dark:bg-amber-950/20">
                          <span className="text-amber-900 dark:text-amber-200">
                            Laba/Rugi Tahun Lalu Belum Ditutup (&lt;{" "}
                            {report.year_start.slice(0, 4)})
                          </span>
                          <span className="flex shrink-0 items-center gap-3 font-mono tabular-nums">
                            <span
                              className={
                                parseDecimal(
                                  report.pasiva.ekuitas.laba_rugi_tahun_lalu
                                ) < 0
                                  ? "text-rose-700 dark:text-rose-400"
                                  : "text-foreground"
                              }
                            >
                              {formatIdr(report.pasiva.ekuitas.laba_rugi_tahun_lalu)}
                            </span>
                            <span className="w-14 text-right text-[11px] text-muted-foreground">
                              {formatPercent(
                                report.pasiva.ekuitas.laba_rugi_tahun_lalu_percent
                              )}
                            </span>
                          </span>
                        </div>
                      )}

                      {/* Laba/Rugi Berjalan (YTD) — clickable to inspect 8-line P&L breakdown */}
                      <div>
                        <button
                          type="button"
                          onClick={() => setShowPlBreakdown((prev) => !prev)}
                          className="flex w-full items-center justify-between gap-2 bg-[#159c9b]/10 px-3 py-2 text-left text-xs font-semibold transition-colors hover:bg-[#159c9b]/18"
                        >
                          <span className="flex items-center gap-1.5 text-[#0f7473] dark:text-[#7ee2e1]">
                            {showPlBreakdown ? (
                              <ChevronDownIcon
                                aria-hidden="true"
                                className="size-3.5 shrink-0"
                              />
                            ) : (
                              <ChevronRightIcon
                                aria-hidden="true"
                                className="size-3.5 shrink-0"
                              />
                            )}
                            <span>
                              Laba/Rugi Berjalan ({formatDateId(report.year_start)}{" "}
                              s/d {formatDateId(report.as_of)})
                            </span>
                          </span>
                          <span className="flex shrink-0 items-center gap-3 font-mono tabular-nums">
                            <span
                              className={
                                parseDecimal(
                                  report.pasiva.ekuitas.laba_rugi_berjalan
                                ) < 0
                                  ? "text-rose-700 dark:text-rose-400"
                                  : "text-[#0f7473] dark:text-[#7ee2e1]"
                              }
                            >
                              {formatIdr(report.pasiva.ekuitas.laba_rugi_berjalan)}
                            </span>
                            <span className="w-14 text-right text-[11px] text-muted-foreground">
                              {formatPercent(
                                report.pasiva.ekuitas.laba_rugi_berjalan_percent
                              )}
                            </span>
                          </span>
                        </button>

                        {showPlBreakdown && (
                          <div className="space-y-1 border-t border-border/50 bg-background px-6 py-2.5 text-[11px]">
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Pendapatan</span>
                              <span className="font-mono tabular-nums">
                                {formatIdr(report.pl_breakdown.pendapatan)}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">
                                (-) Retur Pendapatan
                              </span>
                              <span className="font-mono tabular-nums">
                                {formatIdr(report.pl_breakdown.retur_pendapatan)}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">
                                (-) Potongan Pendapatan
                              </span>
                              <span className="font-mono tabular-nums">
                                {formatIdr(report.pl_breakdown.potongan_pendapatan)}
                              </span>
                            </div>
                            <div className="flex justify-between border-t border-border/40 pt-1 font-semibold">
                              <span>Pendapatan Bersih</span>
                              <span className="font-mono tabular-nums">
                                {formatIdr(report.pl_breakdown.pendapatan_bersih)}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">
                                (-) Beban Pokok Pendapatan (HPP)
                              </span>
                              <span className="font-mono tabular-nums">
                                {formatIdr(
                                  report.pl_breakdown.beban_pokok_pendapatan
                                )}
                              </span>
                            </div>
                            <div className="flex justify-between border-t border-border/40 pt-1 font-semibold">
                              <span>Laba Kotor</span>
                              <span className="font-mono tabular-nums">
                                {formatIdr(report.pl_breakdown.laba_kotor)}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">
                                (-) Beban Pendapatan
                              </span>
                              <span className="font-mono tabular-nums">
                                {formatIdr(report.pl_breakdown.beban_pendapatan)}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">
                                (-) Beban Administrasi & Umum
                              </span>
                              <span className="font-mono tabular-nums">
                                {formatIdr(
                                  report.pl_breakdown.beban_administrasi_umum
                                )}
                              </span>
                            </div>
                            <div className="flex justify-between border-t border-border/40 pt-1 font-semibold">
                              <span>Laba Operasional</span>
                              <span className="font-mono tabular-nums">
                                {formatIdr(report.pl_breakdown.laba_operasional)}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">
                                (+) Pendapatan Non Operasional
                              </span>
                              <span className="font-mono tabular-nums">
                                {formatIdr(
                                  report.pl_breakdown.pendapatan_non_operasional
                                )}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">
                                (-) Beban Non Operasional
                              </span>
                              <span className="font-mono tabular-nums">
                                {formatIdr(
                                  report.pl_breakdown.beban_non_operasional
                                )}
                              </span>
                            </div>
                            <div className="flex justify-between border-t border-border/60 pt-1 font-bold text-[#0f7473] dark:text-[#7ee2e1]">
                              <span>Laba/Rugi Berjalan YTD</span>
                              <span className="font-mono tabular-nums">
                                {formatIdr(report.pl_breakdown.laba_rugi_berjalan)}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between rounded-md bg-muted/55 px-3 py-1.5 text-xs font-bold">
                      <span>Total Ekuitas</span>
                      <span className="flex items-center gap-3 font-mono tabular-nums">
                        <span>{formatIdr(report.pasiva.ekuitas.total)}</span>
                        <span className="w-14 text-right text-[11px] text-muted-foreground">
                          {formatPercent(report.pasiva.ekuitas.percent)}
                        </span>
                      </span>
                    </div>
                  </div>
                </CardContent>

                <div className="flex items-center justify-between rounded-b-xl border-t border-border/80 bg-[#159c9b]/10 px-4 py-3 text-sm font-bold text-[#0f7473] dark:bg-[#106d6c]/40 dark:text-[#dffaf9]">
                  <span>TOTAL PASIVA</span>
                  <span className="flex items-center gap-3 font-mono tabular-nums">
                    <span>Rp {formatIdr(report.pasiva.total)}</span>
                    <span className="w-14 text-right text-xs">100,00%</span>
                  </span>
                </div>
              </Card>
            </div>
          </>
        )}
      </div>
    </AppLayout>
  )
}
