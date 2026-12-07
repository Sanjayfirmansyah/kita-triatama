import { Link } from "@inertiajs/react"
import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  ChevronRightIcon,
  FileSpreadsheetIcon,
  LandmarkIcon,
  ListTreeIcon,
  ScaleIcon,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { AppLayout } from "@/layouts/app-layout"
import { formatDateId, formatIdr } from "@/lib/accounting-format"

interface CompanyAccountingSummary {
  id: number
  code: string
  name: string
  legal_name: string
  legacy_prefix: string | null
  total_accounts: number
  total_level5: number
  filled_count: number
  total_debit: string
  total_credit: string
  difference: string
  is_balanced: boolean
  duplicate_code_count: number
  journals_count: number
  draft_journals_count: number
  latest_journal_date: string | null
}

interface AccountingIndexProps {
  companySummaries: CompanyAccountingSummary[]
  access: {
    coa: boolean
    beginning_balance: boolean
    reports: boolean
  }
}

export default function AccountingIndexPage({
  companySummaries,
  access,
}: AccountingIndexProps) {
  const quickMenus = [
    {
      key: "coa",
      title: "Perkiraan (COA)",
      description:
        "Kelola struktur akun 5 level, kode otomatis/manual, klasifikasi 42 jenis jurnal, urutan, dan export Excel.",
      href: "/accounting/coa",
      icon: ListTreeIcon,
      accent:
        "bg-[#092f60]/10 text-[#092f60] dark:bg-[#3894e0]/20 dark:text-[#6db8f7]",
      allowed: access.coa,
    },
    {
      key: "beginning_balance",
      title: "Saldo Awal",
      description:
        "Atur saldo awal Debet/Kredit perkiraan Level 5 per entitas PT melalui edit cepat maupun Export/Import Excel.",
      href: "/accounting/beginning-balances",
      icon: ScaleIcon,
      accent:
        "bg-[#159c9b]/12 text-[#159c9b] dark:bg-[#2ec4c2]/20 dark:text-[#4dd0cf]",
      allowed: access.beginning_balance,
    },
    {
      key: "balance_sheet",
      title: "Laporan Neraca (%)",
      description:
        "Neraca Aktiva vs Kewajiban & Ekuitas berdampingan dengan komposisi (%), rincian L/R Berjalan YTD, dan audit selisih.",
      href: "/accounting/reports/balance-sheet",
      icon: LandmarkIcon,
      accent:
        "bg-[#092f60]/10 text-[#092f60] dark:bg-[#3894e0]/20 dark:text-[#6db8f7]",
      allowed: access.reports,
    },
    {
      key: "trial_balance",
      title: "Neraca Saldo",
      description:
        "Ringkasan Saldo Awal, Mutasi, Penyesuaian, dan Saldo Akhir D/K seluruh akun Level 5 dengan filter cepat.",
      href: "/accounting/reports/trial-balance",
      icon: ScaleIcon,
      accent:
        "bg-[#159c9b]/12 text-[#159c9b] dark:bg-[#2ec4c2]/20 dark:text-[#4dd0cf]",
      allowed: access.reports,
    },
    {
      key: "worksheet",
      title: "Neraca Lajur (12 Kolom)",
      description:
        "Kertas kerja 12 kolom (Saldo Awal, Mutasi, Penyesuaian, Saldo Akhir, Laba Rugi, Neraca) + baris Laba/Rugi Bersih.",
      href: "/accounting/reports/worksheet",
      icon: FileSpreadsheetIcon,
      accent:
        "bg-[#092f60]/10 text-[#092f60] dark:bg-[#3894e0]/20 dark:text-[#6db8f7]",
      allowed: access.reports,
    },
  ]

  return (
    <AppLayout title="Ringkasan Accounting">
      <div className="space-y-6">
        <Card className="border-border/80">
          <CardHeader>
            <CardTitle className="text-[#092f60] dark:text-[#edf5ff]">
              Modul Accounting Satu Pintu (Multi-PT)
            </CardTitle>
            <CardDescription>
              Migrasi sistem legacy acc ke KITA: Master Perkiraan (COA), Saldo
              Awal, serta rangkaian Laporan Neraca (Neraca %, Neraca Saldo,
              Neraca Lajur) dengan perhitungan presisi tinggi.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {quickMenus.map((menu) => {
                const Icon = menu.icon
                const cardBody = (
                  <div className="flex h-full flex-col justify-between gap-3 rounded-xl border border-border/80 bg-background/60 p-4 transition-colors hover:border-[#4386c4]/60 hover:bg-[#e9f2fc]/50 dark:bg-[#10243b]/60 dark:hover:bg-[#17314e]">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div
                          className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${menu.accent}`}
                        >
                          <Icon aria-hidden="true" className="size-5" />
                        </div>
                        <h2 className="text-sm font-semibold text-[#092f60] dark:text-[#edf5ff]">
                          {menu.title}
                        </h2>
                      </div>
                      {menu.allowed ? (
                        <ChevronRightIcon
                          aria-hidden="true"
                          className="size-4 text-muted-foreground"
                        />
                      ) : (
                        <Badge variant="outline">Terbatas</Badge>
                      )}
                    </div>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {menu.description}
                    </p>
                  </div>
                )

                if (!menu.allowed) {
                  return <div key={menu.key}>{cardBody}</div>
                }

                return (
                  <Link key={menu.key} href={menu.href} className="block">
                    {cardBody}
                  </Link>
                )
              })}
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/80">
          <CardHeader>
            <CardTitle className="text-base text-[#092f60] dark:text-[#edf5ff]">
              Status COA, Saldo Awal &amp; Jurnal per Entitas PT
            </CardTitle>
            <CardDescription>
              Klik entitas PT untuk langsung membuka Master COA, Saldo Awal,
              atau Laporan Neraca perusahaan tersebut.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-2">
              {companySummaries.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-4 rounded-xl border border-border/80 bg-card p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-[#092f60] dark:text-[#6db8f7]">
                          {item.code}
                        </span>
                        {item.duplicate_code_count > 0 && (
                          <Badge
                            variant="outline"
                            className="border-amber-500/60 text-[11px] text-amber-700 dark:text-amber-300"
                          >
                            {item.duplicate_code_count} kode duplikat legacy
                          </Badge>
                        )}
                        {item.draft_journals_count > 0 && (
                          <Badge
                            variant="outline"
                            className="border-[#4386c4]/50 text-[11px] text-[#092f60] dark:text-[#9bc9f6]"
                          >
                            {item.draft_journals_count} jurnal draft
                          </Badge>
                        )}
                      </div>
                      <h3 className="mt-0.5 text-sm font-semibold text-foreground">
                        {item.name}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        {item.legal_name}
                      </p>
                    </div>

                    {item.total_accounts === 0 ? (
                      <Badge variant="outline" className="text-muted-foreground">
                        Belum ada COA
                      </Badge>
                    ) : item.is_balanced ? (
                      <Badge className="gap-1 bg-[#159c9b] text-white hover:bg-[#159c9b]">
                        <CheckCircle2Icon aria-hidden="true" className="size-3" />
                        Balance
                      </Badge>
                    ) : (
                      <Badge variant="destructive" className="gap-1">
                        <AlertTriangleIcon aria-hidden="true" className="size-3" />
                        Selisih
                      </Badge>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted/40 p-3 text-xs sm:grid-cols-4">
                    <div>
                      <div className="text-muted-foreground">Total COA</div>
                      <div className="mt-0.5 font-mono font-semibold tabular-nums text-foreground">
                        {item.total_accounts.toLocaleString("id-ID")}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        Lv 5: {item.total_level5.toLocaleString("id-ID")}
                      </div>
                    </div>
                    <div>
                      <div className="text-muted-foreground">Total Jurnal</div>
                      <div className="mt-0.5 font-mono font-semibold tabular-nums text-foreground">
                        {item.journals_count.toLocaleString("id-ID")}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        s/d {formatDateId(item.latest_journal_date)}
                      </div>
                    </div>
                    <div>
                      <div className="text-muted-foreground">Saldo Debet</div>
                      <div className="mt-0.5 font-mono font-semibold tabular-nums text-foreground">
                        {formatIdr(item.total_debit)}
                      </div>
                    </div>
                    <div>
                      <div className="text-muted-foreground">Saldo Kredit</div>
                      <div className="mt-0.5 font-mono font-semibold tabular-nums text-foreground">
                        {formatIdr(item.total_credit)}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {access.coa && (
                      <Link
                        href={`/accounting/coa?company_id=${item.id}`}
                        className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                      >
                        COA
                        <ChevronRightIcon aria-hidden="true" className="size-3" />
                      </Link>
                    )}
                    {access.beginning_balance && (
                      <Link
                        href={`/accounting/beginning-balances?company_id=${item.id}`}
                        className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                      >
                        Saldo Awal
                        <ChevronRightIcon aria-hidden="true" className="size-3" />
                      </Link>
                    )}
                    {access.reports && (
                      <>
                        <Link
                          href={`/accounting/reports/balance-sheet?company_id=${item.id}`}
                          className="inline-flex items-center gap-1 rounded-md border border-[#092f60]/30 bg-[#092f60]/8 px-2.5 py-1.5 text-xs font-semibold text-[#092f60] transition-colors hover:bg-[#092f60]/15 dark:border-[#3894e0]/40 dark:bg-[#3894e0]/15 dark:text-[#9bc9f6]"
                        >
                          Neraca (%)
                          <ChevronRightIcon aria-hidden="true" className="size-3" />
                        </Link>
                        <Link
                          href={`/accounting/reports/trial-balance?company_id=${item.id}`}
                          className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                        >
                          Neraca Saldo
                          <ChevronRightIcon aria-hidden="true" className="size-3" />
                        </Link>
                        <Link
                          href={`/accounting/reports/worksheet?company_id=${item.id}`}
                          className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                        >
                          Neraca Lajur
                          <ChevronRightIcon aria-hidden="true" className="size-3" />
                        </Link>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  )
}
