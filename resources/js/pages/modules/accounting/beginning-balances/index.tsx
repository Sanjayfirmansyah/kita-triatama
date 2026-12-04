import * as React from "react"
import { Link, router, useForm } from "@inertiajs/react"
import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  DownloadIcon,
  ListTreeIcon,
  PencilIcon,
  RotateCcwIcon,
  SearchIcon,
  UploadIcon,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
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
import { NativeSelect } from "@/components/ui/native-select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { AppLayout } from "@/layouts/app-layout"
import {
  formatDateId,
  formatIdr,
  formatIdrOrDash,
} from "@/lib/accounting-format"

interface CompanyOption {
  id: number
  code: string
  name: string
  legal_name: string
  legacy_prefix: string | null
}

interface BeginningBalanceRow {
  id: number
  legacy_id: number | null
  code: string
  name: string
  journal_type: string
  journal_type_label: string
  normal_balance: string
  groups: string
  is_contra: boolean
  beginning_balance_debit: string
  beginning_balance_credit: string
  beginning_balance_date: string | null
}

interface PaginationMeta {
  current_page: number
  last_page: number
  per_page: number
  total: number
  from: number | null
  to: number | null
}

interface BeginningBalancesIndexProps {
  accounts: BeginningBalanceRow[]
  pagination: PaginationMeta
  filters: {
    search: string
    only_nonzero: boolean
    per_page: number
  }
  companies: CompanyOption[]
  activeCompanyId: number | null
  summary: {
    total_accounts: number
    total_level5: number
    filled_count: number
    total_debit: string
    total_credit: string
    difference: string
    is_balanced: boolean
    duplicate_code_count: number
  }
  canManage: boolean
}

export default function BeginningBalancesIndexPage({
  accounts,
  pagination,
  filters,
  companies,
  activeCompanyId,
  summary,
  canManage,
}: BeginningBalancesIndexProps) {
  const [search, setSearch] = React.useState(filters.search)
  const [onlyNonZero, setOnlyNonZero] = React.useState(filters.only_nonzero)
  const [perPage, setPerPage] = React.useState(String(filters.per_page))
  const [editingRow, setEditingRow] =
    React.useState<BeginningBalanceRow | null>(null)
  const fileInputRef = React.useRef<HTMLInputElement | null>(null)

  React.useEffect(() => {
    setSearch(filters.search)
    setOnlyNonZero(filters.only_nonzero)
    setPerPage(String(filters.per_page))
  }, [filters])

  const activeCompany = React.useMemo(
    () => companies.find((c) => c.id === activeCompanyId) ?? null,
    [companies, activeCompanyId]
  )

  const uploadForm = useForm<{
    company_id: string
    file: File | null
    beginning_balance_date: string
  }>({
    company_id: activeCompanyId ? String(activeCompanyId) : "",
    file: null,
    beginning_balance_date: "",
  })

  React.useEffect(() => {
    uploadForm.setData("company_id", activeCompanyId ? String(activeCompanyId) : "")
  }, [activeCompanyId])

  const editForm = useForm({
    beginning_balance_debit: "",
    beginning_balance_credit: "",
    beginning_balance_date: "",
  })

  const visitWithParams = (
    overrides: Record<string, string | number | boolean | undefined>
  ) => {
    const query: Record<string, string> = {}
    const merged: Record<string, string | number | boolean | undefined> = {
      company_id: activeCompanyId ? String(activeCompanyId) : "",
      search,
      only_nonzero: onlyNonZero ? "1" : "",
      per_page: perPage,
      ...overrides,
    }
    for (const [k, v] of Object.entries(merged)) {
      if (v !== undefined && v !== "" && v !== false) {
        query[k] = String(v)
      }
    }
    router.get("/accounting/beginning-balances", query, {
      preserveState: true,
      preserveScroll: true,
      replace: true,
    })
  }

  const handleSwitchCompany = (companyId: number) => {
    router.get(
      "/accounting/beginning-balances",
      { company_id: companyId, per_page: perPage },
      { preserveState: false }
    )
  }

  const handleUploadSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!uploadForm.data.file) return

    uploadForm.post("/accounting/beginning-balances/import", {
      forceFormData: true,
      preserveScroll: true,
      onSuccess: () => {
        uploadForm.reset("file")
        if (fileInputRef.current) {
          fileInputRef.current.value = ""
        }
      },
    })
  }

  const openQuickEdit = (row: BeginningBalanceRow) => {
    setEditingRow(row)
    editForm.clearErrors()
    editForm.setData({
      beginning_balance_debit:
        Number(row.beginning_balance_debit) > 0
          ? row.beginning_balance_debit
          : "",
      beginning_balance_credit:
        Number(row.beginning_balance_credit) > 0
          ? row.beginning_balance_credit
          : "",
      beginning_balance_date:
        row.beginning_balance_date ?? new Date().toISOString().slice(0, 10),
    })
  }

  const handleQuickEditSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingRow) return

    editForm.put(`/accounting/beginning-balances/${editingRow.id}`, {
      preserveScroll: true,
      onSuccess: () => {
        setEditingRow(null)
      },
    })
  }

  return (
    <AppLayout title="Saldo Awal">
      <div className="space-y-4">
        {/* Company Switcher Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/80 bg-card px-4 py-3">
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
                  onClick={() => handleSwitchCompany(company.id)}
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

          {activeCompanyId && (
            <Link
              href={`/accounting/coa?company_id=${activeCompanyId}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
            >
              <ListTreeIcon aria-hidden="true" className="size-3.5" />
              Kembali ke Perkiraan (COA)
            </Link>
          )}
        </div>

        {/* Balance Verification Strip */}
        <div className="grid gap-3 md:grid-cols-3">
          <div className="rounded-xl border border-border/80 bg-card p-4">
            <div className="text-xs font-medium text-muted-foreground">
              Total Saldo Awal Debet ({summary.filled_count} akun bersaldo)
            </div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums text-[#092f60] dark:text-[#edf5ff]">
              Rp {formatIdr(summary.total_debit)}
            </div>
          </div>

          <div className="rounded-xl border border-border/80 bg-card p-4">
            <div className="text-xs font-medium text-muted-foreground">
              Total Saldo Awal Kredit ({summary.total_level5.toLocaleString("id-ID")} akun Lv 5)
            </div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums text-[#092f60] dark:text-[#edf5ff]">
              Rp {formatIdr(summary.total_credit)}
            </div>
          </div>

          <div
            className={`rounded-xl border p-4 ${
              summary.is_balanced
                ? "border-[#159c9b]/40 bg-[#159c9b]/10 dark:bg-[#159c9b]/15"
                : "border-destructive/50 bg-destructive/10"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">
                Status Keseimbangan (Debet - Kredit)
              </span>
              {summary.is_balanced ? (
                <Badge className="gap-1 bg-[#159c9b] text-white hover:bg-[#159c9b]">
                  <CheckCircle2Icon aria-hidden="true" className="size-3" />
                  BALANCE
                </Badge>
              ) : (
                <Badge variant="destructive" className="gap-1">
                  <AlertTriangleIcon aria-hidden="true" className="size-3" />
                  TIDAK BALANCE
                </Badge>
              )}
            </div>
            <div
              className={`mt-1 font-mono text-xl font-bold tabular-nums ${
                summary.is_balanced
                  ? "text-[#0f7473] dark:text-[#4dd0cf]"
                  : "text-destructive"
              }`}
            >
              Rp {formatIdr(summary.difference)}
            </div>
          </div>
        </div>

        <Card className="border-border/80">
          <CardHeader>
            <CardTitle className="text-[#092f60] dark:text-[#edf5ff]">
              Saldo Awal Perkiraan (Level 5) {activeCompany ? `— ${activeCompany.name}` : ""}
            </CardTitle>
            <CardDescription>
              Upload file Excel (format 5 kolom kompatibel acc) atau edit cepat
              per baris untuk memperbarui saldo awal.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {/* Toolbar: Kiri = Upload/Download Excel (persis acc), Kanan = Search */}
            <div className="grid gap-4 lg:grid-cols-12">
              <div className="rounded-xl border border-amber-500/40 bg-amber-50/60 p-3.5 dark:bg-amber-950/20 lg:col-span-7">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <UploadIcon aria-hidden="true" className="size-4 text-amber-700 dark:text-amber-400" />
                    Upload File Excel Saldo Awal
                  </div>
                  {activeCompanyId && (
                    <a
                      href={`/accounting/beginning-balances/template?company_id=${activeCompanyId}`}
                      className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                    >
                      <DownloadIcon aria-hidden="true" className="size-3.5" />
                      Download Contoh Excel
                    </a>
                  )}
                </div>

                {canManage ? (
                  <form
                    onSubmit={handleUploadSubmit}
                    className="flex flex-wrap items-end gap-2"
                  >
                    <div className="min-w-[200px] flex-1">
                      <Input
                        ref={fileInputRef}
                        type="file"
                        accept=".xlsx,.xls"
                        onChange={(e) =>
                          uploadForm.setData(
                            "file",
                            e.target.files?.[0] ?? null
                          )
                        }
                        className="h-9 bg-background text-xs file:mr-2 file:rounded file:border-0 file:bg-muted file:px-2 file:py-1 file:text-xs"
                      />
                    </div>
                    <div className="w-36">
                      <Input
                        type="date"
                        value={uploadForm.data.beginning_balance_date}
                        onChange={(e) =>
                          uploadForm.setData(
                            "beginning_balance_date",
                            e.target.value
                          )
                        }
                        aria-label="Tanggal saldo awal (opsional)"
                        title="Tanggal saldo awal (opsional)"
                        className="h-9 bg-background text-xs"
                      />
                    </div>
                    <Button
                      type="submit"
                      size="sm"
                      className="h-9"
                      disabled={uploadForm.processing || !uploadForm.data.file}
                    >
                      <UploadIcon aria-hidden="true" className="mr-1.5 size-3.5" />
                      {uploadForm.processing ? "Mengunggah..." : "Upload"}
                    </Button>
                  </form>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Anda hanya memiliki izin baca. Hubungi Manager Accounting
                    untuk mengunggah saldo awal.
                  </p>
                )}

                {uploadForm.errors.file && (
                  <p className="mt-2 text-xs font-medium text-destructive">
                    {uploadForm.errors.file}
                  </p>
                )}
              </div>

              <div className="flex flex-col justify-between gap-2.5 rounded-xl border border-border/80 bg-muted/35 p-3.5 lg:col-span-5">
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    visitWithParams({ page: 1 })
                  }}
                  className="flex items-center gap-1.5"
                >
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari kode atau nama perkiraan..."
                    aria-label="Cari saldo awal"
                    className="h-9 bg-background text-sm"
                  />
                  <Button type="submit" size="sm" className="h-9">
                    <SearchIcon aria-hidden="true" className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    className="h-9 w-9 shrink-0"
                    onClick={() => {
                      setSearch("")
                      setOnlyNonZero(false)
                      visitWithParams({ search: "", only_nonzero: "", page: 1 })
                    }}
                    aria-label="Reset pencarian"
                  >
                    <RotateCcwIcon aria-hidden="true" className="size-3.5" />
                  </Button>
                </form>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-muted-foreground">
                    <Checkbox
                      checked={onlyNonZero}
                      onCheckedChange={(checked) => {
                        const next = Boolean(checked)
                        setOnlyNonZero(next)
                        visitWithParams({ only_nonzero: next ? "1" : "", page: 1 })
                      }}
                    />
                    <span>Hanya yang bersaldo (&gt; 0)</span>
                  </label>

                  <div className="flex items-center gap-1.5">
                    <span className="text-muted-foreground">Baris:</span>
                    <NativeSelect
                      value={perPage}
                      onChange={(e) => {
                        const next = e.target.value
                        setPerPage(next)
                        visitWithParams({ per_page: next, page: 1 })
                      }}
                      aria-label="Jumlah baris"
                      className="h-7 w-20 bg-background text-xs"
                    >
                      <option value="25">25</option>
                      <option value="45">45</option>
                      <option value="100">100</option>
                    </NativeSelect>
                  </div>
                </div>
              </div>
            </div>

            {/* Tabel Saldo Awal — urutan kolom persis acc + Edit Cepat */}
            <div className="overflow-x-auto rounded-lg border border-border/80">
              <Table>
                <TableHeader>
                  <TableRow className="bg-[#092f60] text-white hover:bg-[#092f60] dark:bg-[#132944]">
                    <TableHead className="min-w-[280px] text-xs font-semibold text-white">
                      Nama
                    </TableHead>
                    <TableHead className="w-32 text-center text-xs font-semibold text-white">
                      Tanggal
                    </TableHead>
                    <TableHead className="w-48 text-center text-xs font-semibold text-white">
                      Jenis Jurnal
                    </TableHead>
                    <TableHead className="w-44 text-right text-xs font-semibold text-white">
                      Saldo Awal-Debit
                    </TableHead>
                    <TableHead className="w-44 text-right text-xs font-semibold text-white">
                      Saldo Awal-Credit
                    </TableHead>
                    <TableHead className="w-20 text-center text-xs font-semibold text-white">
                      Aksi
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {accounts.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={6}
                        className="py-10 text-center text-sm text-muted-foreground"
                      >
                        Tidak ada perkiraan Level 5 yang cocok.
                      </TableCell>
                    </TableRow>
                  ) : (
                    accounts.map((row) => {
                      const hasValue =
                        Number(row.beginning_balance_debit) > 0 ||
                        Number(row.beginning_balance_credit) > 0

                      return (
                        <TableRow
                          key={row.id}
                          className={
                            hasValue
                              ? "bg-emerald-50/45 dark:bg-emerald-950/20"
                              : ""
                          }
                        >
                          <TableCell>
                            <div className="flex flex-wrap items-center gap-1.5 text-sm">
                              <span className="font-mono text-xs font-bold text-[#092f60] dark:text-[#6db8f7]">
                                ({row.code})
                              </span>
                              <span className="text-foreground">{row.name}</span>
                              {row.is_contra && (
                                <Badge
                                  variant="outline"
                                  className="h-4 border-rose-400/60 px-1.5 text-[10px] text-rose-700 dark:text-rose-300"
                                >
                                  Kontra
                                </Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-center font-mono text-xs text-muted-foreground">
                            {formatDateId(row.beginning_balance_date)}
                          </TableCell>
                          <TableCell className="text-center text-xs text-foreground">
                            {row.journal_type_label}
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs font-semibold tabular-nums text-foreground">
                            {formatIdrOrDash(row.beginning_balance_debit)}
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs font-semibold tabular-nums text-foreground">
                            {formatIdrOrDash(row.beginning_balance_credit)}
                          </TableCell>
                          <TableCell className="text-center">
                            {canManage ? (
                              <Button
                                type="button"
                                variant="outline"
                                size="icon-sm"
                                onClick={() => openQuickEdit(row)}
                                aria-label={`Edit saldo awal ${row.code}`}
                              >
                                <PencilIcon aria-hidden="true" className="size-3.5" />
                              </Button>
                            ) : (
                              <span className="text-xs text-muted-foreground">-</span>
                            )}
                          </TableCell>
                        </TableRow>
                      )
                    })
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Pagination */}
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
              <div>
                Menampilkan{" "}
                <strong className="font-mono text-foreground">
                  {pagination.from ?? 0}–{pagination.to ?? 0}
                </strong>{" "}
                dari{" "}
                <strong className="font-mono text-foreground">
                  {pagination.total.toLocaleString("id-ID")}
                </strong>{" "}
                akun Level 5 (Halaman {pagination.current_page} /{" "}
                {pagination.last_page})
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pagination.current_page <= 1}
                  onClick={() => visitWithParams({ page: 1 })}
                >
                  Awal
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pagination.current_page <= 1}
                  onClick={() =>
                    visitWithParams({ page: pagination.current_page - 1 })
                  }
                >
                  Sebelumnya
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pagination.current_page >= pagination.last_page}
                  onClick={() =>
                    visitWithParams({ page: pagination.current_page + 1 })
                  }
                >
                  Berikutnya
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pagination.current_page >= pagination.last_page}
                  onClick={() => visitWithParams({ page: pagination.last_page })}
                >
                  Akhir
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Dialog Edit Cepat Saldo Awal */}
      <Dialog
        open={Boolean(editingRow)}
        onOpenChange={(open) => {
          if (!open) setEditingRow(null)
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Saldo Awal</DialogTitle>
            <DialogDescription>
              <span className="font-mono font-semibold text-foreground">
                ({editingRow?.code})
              </span>{" "}
              {editingRow?.name}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleQuickEditSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="quick-bb-debit">Saldo Awal Debit</Label>
              <Input
                id="quick-bb-debit"
                value={editForm.data.beginning_balance_debit}
                onChange={(e) =>
                  editForm.setData("beginning_balance_debit", e.target.value)
                }
                placeholder="0.00"
                className="font-mono tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="quick-bb-credit">Saldo Awal Kredit</Label>
              <Input
                id="quick-bb-credit"
                value={editForm.data.beginning_balance_credit}
                onChange={(e) =>
                  editForm.setData("beginning_balance_credit", e.target.value)
                }
                placeholder="0.00"
                className="font-mono tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="quick-bb-date">Tanggal Saldo Awal</Label>
              <Input
                id="quick-bb-date"
                type="date"
                value={editForm.data.beginning_balance_date}
                onChange={(e) =>
                  editForm.setData("beginning_balance_date", e.target.value)
                }
              />
            </div>

            {editForm.errors.beginning_balance_debit && (
              <p className="text-xs text-destructive">
                {editForm.errors.beginning_balance_debit}
              </p>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingRow(null)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={editForm.processing}>
                {editForm.processing ? "Menyimpan..." : "Simpan Saldo"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AppLayout>
  )
}
