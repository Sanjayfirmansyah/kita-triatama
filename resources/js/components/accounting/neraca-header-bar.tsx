import * as React from "react"
import { Link } from "@inertiajs/react"
import {
  AlertTriangleIcon,
  CalendarIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  FileSpreadsheetIcon,
  InfoIcon,
  LandmarkIcon,
  ScaleIcon,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { formatDateId, formatIdr, parseDecimal } from "@/lib/accounting-format"

export interface NeracaCompanyOption {
  id: number
  code: string
  name: string
  legal_name: string
  legacy_prefix: string | null
}

export interface UnbalancedJournalItem {
  id: number
  journal_no: string
  journal_date: string
  journal_type: string
  total_debit: string
  total_credit: string
  diff: string
}

export interface NullCoaSampleItem {
  journal_no: string
  journal_date: string
  debit: string
  credit: string
}

export interface NeracaDiagnostics {
  draft_journals_count: number
  unbalanced_journals: UnbalancedJournalItem[]
  unbalanced_net: string
  unmapped_coa_lines: {
    count: number
    sum_debit: string
    sum_credit: string
    net_d_minus_c: string
    samples: NullCoaSampleItem[]
  }
  prior_year_pl: string
  has_anomalies: boolean
}

type ReportTabKey = "balance-sheet" | "trial-balance" | "worksheet"

interface NeracaHeaderBarProps {
  activeTab: ReportTabKey
  companies: NeracaCompanyOption[]
  activeCompanyId: number | null
  latestJournalDate: string | null
  onSwitchCompany: (companyId: number) => void
}

const REPORT_TABS: Array<{
  key: ReportTabKey
  label: string
  shortLabel: string
  href: string
  icon: React.ComponentType<{ className?: string }>
}> = [
  {
    key: "balance-sheet",
    label: "Neraca (%)",
    shortLabel: "Neraca",
    href: "/accounting/reports/balance-sheet",
    icon: LandmarkIcon,
  },
  {
    key: "trial-balance",
    label: "Neraca Saldo",
    shortLabel: "Neraca Saldo",
    href: "/accounting/reports/trial-balance",
    icon: ScaleIcon,
  },
  {
    key: "worksheet",
    label: "Neraca Lajur",
    shortLabel: "Neraca Lajur",
    href: "/accounting/reports/worksheet",
    icon: FileSpreadsheetIcon,
  },
]

export function NeracaHeaderBar({
  activeTab,
  companies,
  activeCompanyId,
  latestJournalDate,
  onSwitchCompany,
}: NeracaHeaderBarProps) {
  return (
    <div className="space-y-3 rounded-xl border border-border/80 bg-card px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Entitas PT:
          </span>
          {companies.map((company) => {
            const isActive = company.id === activeCompanyId
            return (
              <button
                key={company.id}
                type="button"
                onClick={() => onSwitchCompany(company.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  isActive
                    ? "bg-[#092f60] text-white shadow-xs dark:bg-[#3894e0] dark:text-[#081526]"
                    : "border border-border bg-background text-foreground hover:bg-muted"
                }`}
              >
                {company.code}
              </button>
            )
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 rounded-md border border-border/70 bg-muted/40 px-2.5 py-1">
            <CalendarIcon aria-hidden="true" className="size-3.5 text-[#092f60] dark:text-[#6db8f7]" />
            <span>Data jurnal s/d:</span>
            <strong className="font-mono font-semibold text-foreground">
              {formatDateId(latestJournalDate)}
            </strong>
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-2.5">
        {REPORT_TABS.map((tab) => {
          const Icon = tab.icon
          const isCurrent = tab.key === activeTab
          const href = activeCompanyId
            ? `${tab.href}?company_id=${activeCompanyId}`
            : tab.href
          return (
            <Link
              key={tab.key}
              href={href}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                isCurrent
                  ? "bg-[#159c9b] text-white shadow-xs"
                  : "border border-border/70 bg-background text-foreground hover:bg-muted"
              }`}
            >
              <Icon aria-hidden="true" className="size-3.5" />
              <span>{tab.label}</span>
            </Link>
          )
        })}
      </div>
    </div>
  )
}

interface NeracaDiagnosticsAlertProps {
  diagnostics: NeracaDiagnostics
  includeDraft: boolean
  onToggleDraft: (next: boolean) => void
}

export function NeracaDiagnosticsAlert({
  diagnostics,
  includeDraft,
  onToggleDraft,
}: NeracaDiagnosticsAlertProps) {
  const [expanded, setExpanded] = React.useState(false)

  const hasPriorYearPl = Math.abs(parseDecimal(diagnostics.prior_year_pl)) > 0
  const hasDraftInfo = diagnostics.draft_journals_count > 0
  const hasAnomalies = diagnostics.has_anomalies

  if (!hasAnomalies && !hasDraftInfo && !hasPriorYearPl) {
    return null
  }

  const unmappedCount = diagnostics.unmapped_coa_lines.count
  const unbalancedCount = diagnostics.unbalanced_journals.length

  return (
    <div
      className={`rounded-xl border p-3.5 text-xs ${
        hasAnomalies
          ? "border-amber-500/50 bg-amber-50/75 text-amber-950 dark:border-amber-500/40 dark:bg-amber-950/25 dark:text-amber-100"
          : "border-[#4386c4]/40 bg-[#e9f2fc]/60 text-[#092f60] dark:border-[#3894e0]/35 dark:bg-[#10243b]/70 dark:text-[#d7e9ff]"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          {hasAnomalies ? (
            <AlertTriangleIcon
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400"
            />
          ) : (
            <InfoIcon
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-[#092f60] dark:text-[#6db8f7]"
            />
          )}

          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 font-semibold">
              <span>
                {hasAnomalies
                  ? "Audit Data Jurnal: Terdeteksi Anomali Data Sumber Legacy"
                  : "Informasi Periode & Status Jurnal"}
              </span>
              {unmappedCount > 0 && (
                <Badge
                  variant="outline"
                  className="border-amber-600/50 bg-background/80 font-mono text-[11px] text-amber-800 dark:text-amber-200"
                >
                  {unmappedCount} baris tanpa COA (Rp{" "}
                  {formatIdr(diagnostics.unmapped_coa_lines.net_d_minus_c)})
                </Badge>
              )}
              {unbalancedCount > 0 && (
                <Badge
                  variant="outline"
                  className="border-rose-600/50 bg-background/80 font-mono text-[11px] text-rose-700 dark:text-rose-300"
                >
                  {unbalancedCount} jurnal tidak balance (Rp{" "}
                  {formatIdr(diagnostics.unbalanced_net)})
                </Badge>
              )}
              {hasPriorYearPl && (
                <Badge
                  variant="outline"
                  className="border-[#4386c4]/50 bg-background/80 font-mono text-[11px] text-[#092f60] dark:text-[#9bc9f6]"
                >
                  L/R Tahun Lalu Belum Ditutup: Rp{" "}
                  {formatIdr(diagnostics.prior_year_pl)}
                </Badge>
              )}
            </div>

            {hasAnomalies && (
              <p className="leading-relaxed opacity-90">
                Selisih pada laporan bukan kesalahan rumus, melainkan berasal
                dari data jurnal mentah di database legacy yang belum lengkap
                (COA kosong atau jurnal tidak seimbang).
              </p>
            )}

            {hasDraftInfo && (
              <p className="leading-relaxed opacity-90">
                Terdapat{" "}
                <strong className="font-mono">
                  {diagnostics.draft_journals_count.toLocaleString("id-ID")}
                </strong>{" "}
                jurnal berstatus <strong>Draft</strong> sampai tanggal laporan (
                {includeDraft
                  ? "saat ini sedang disertakan dalam perhitungan"
                  : "saat ini tidak disertakan sesuai standar akuntansi"}
                ).
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasDraftInfo && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 bg-background text-xs"
              onClick={() => onToggleDraft(!includeDraft)}
            >
              {includeDraft ? "Tampilkan Posting Saja" : "Simulasi + Draft"}
            </Button>
          )}
          {hasAnomalies && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 bg-background text-xs"
              onClick={() => setExpanded((prev) => !prev)}
            >
              {expanded ? (
                <ChevronDownIcon aria-hidden="true" className="mr-1 size-3.5" />
              ) : (
                <ChevronRightIcon aria-hidden="true" className="mr-1 size-3.5" />
              )}
              {expanded ? "Sembunyikan Rincian" : "Lihat Rincian Audit"}
            </Button>
          )}
        </div>
      </div>

      {hasAnomalies && expanded && (
        <div className="mt-3 grid gap-3 border-t border-amber-500/30 pt-3 md:grid-cols-2">
          {unbalancedCount > 0 && (
            <div className="rounded-lg border border-amber-500/30 bg-background/80 p-2.5">
              <div className="mb-1.5 font-semibold text-foreground">
                Jurnal Tidak Balance ({unbalancedCount})
              </div>
              <div className="max-h-40 space-y-1 overflow-y-auto font-mono text-[11px]">
                {diagnostics.unbalanced_journals.map((j) => (
                  <div
                    key={j.id}
                    className="flex items-center justify-between gap-2 border-b border-border/40 pb-1 last:border-0"
                  >
                    <span>
                      <strong>{j.journal_no}</strong> ({formatDateId(j.journal_date)} •{" "}
                      {j.journal_type})
                    </span>
                    <span className="font-semibold tabular-nums text-rose-700 dark:text-rose-400">
                      Selisih {formatIdr(j.diff)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {unmappedCount > 0 && (
            <div className="rounded-lg border border-amber-500/30 bg-background/80 p-2.5">
              <div className="mb-1.5 font-semibold text-foreground">
                Baris Jurnal Tanpa Akun COA ({unmappedCount} baris • D:{" "}
                {formatIdr(diagnostics.unmapped_coa_lines.sum_debit)} | K:{" "}
                {formatIdr(diagnostics.unmapped_coa_lines.sum_credit)})
              </div>
              <div className="max-h-40 space-y-1 overflow-y-auto font-mono text-[11px]">
                {diagnostics.unmapped_coa_lines.samples.map((s, idx) => (
                  <div
                    key={`${s.journal_no}-${idx}`}
                    className="flex items-center justify-between gap-2 border-b border-border/40 pb-1 last:border-0"
                  >
                    <span>
                      <strong>{s.journal_no}</strong> ({formatDateId(s.journal_date)})
                    </span>
                    <span className="tabular-nums text-foreground">
                      D: {formatIdr(s.debit)} | K: {formatIdr(s.credit)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
