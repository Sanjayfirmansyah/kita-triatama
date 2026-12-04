import * as React from "react"
import { Link, router, useForm } from "@inertiajs/react"
import {
  AlertTriangleIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  CheckCircle2Icon,
  CheckIcon,
  DownloadIcon,
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  ScaleIcon,
  SearchIcon,
  Trash2Icon,
} from "lucide-react"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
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
import { Switch } from "@/components/ui/switch"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { AppLayout } from "@/layouts/app-layout"
import { formatIdr, formatIdrOrDash } from "@/lib/accounting-format"

interface CompanyOption {
  id: number
  code: string
  name: string
  legal_name: string
  legacy_prefix: string | null
}

interface CoaRow {
  id: number
  legacy_id: number | null
  company_id: number
  parent_id: number | null
  parent_label: string | null
  level: number
  code: string
  code_segment: string
  name: string
  journal_type: string
  journal_type_label: string
  normal_balance: string
  groups: string
  is_contra: boolean
  is_postable: boolean
  beginning_balance_debit: string
  beginning_balance_credit: string
  beginning_balance_date: string | null
  description: string | null
  is_active: boolean
  is_duplicate_code: boolean
}

interface PaginationMeta {
  current_page: number
  last_page: number
  per_page: number
  total: number
  from: number | null
  to: number | null
}

interface JournalTypeOption {
  value: string
  label: string
  category: string
  default_normal_balance: string
  default_group: string
}

interface ParentOption {
  id: number
  code: string
  name: string
  level: number
  label: string
  journal_type: string
  normal_balance: string
  groups: string
}

interface CoaIndexProps {
  accounts: CoaRow[]
  pagination: PaginationMeta
  filters: {
    id: string
    code: string
    name: string
    level: string
    groups: string
    only_postable: boolean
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
  duplicateCodes: string[]
  catalog: {
    journal_types: JournalTypeOption[]
    normal_balances: { value: string; label: string }[]
    post_groups: { value: string; label: string }[]
  }
  canManage: boolean
}

const LEVEL_ROW_STYLES: Record<number, string> = {
  1: "bg-[#092f60]/[0.07] font-semibold dark:bg-[#3894e0]/[0.14]",
  2: "bg-muted/60 font-medium dark:bg-muted/35",
  3: "bg-amber-50/70 dark:bg-amber-950/20",
  4: "bg-sky-50/75 font-medium dark:bg-sky-950/25",
  5: "bg-background hover:bg-emerald-50/40 dark:hover:bg-emerald-950/20",
}

const LEVEL_BADGE_STYLES: Record<number, string> = {
  1: "bg-[#092f60] text-white hover:bg-[#092f60]",
  2: "bg-slate-600 text-white hover:bg-slate-600",
  3: "bg-amber-600 text-white hover:bg-amber-600",
  4: "bg-sky-600 text-white hover:bg-sky-600",
  5: "bg-[#159c9b] text-white hover:bg-[#159c9b]",
}

export default function ChartOfAccountsIndexPage({
  accounts,
  pagination,
  filters,
  companies,
  activeCompanyId,
  summary,
  duplicateCodes,
  catalog,
  canManage,
}: CoaIndexProps) {
  const [filterId, setFilterId] = React.useState(filters.id)
  const [filterCode, setFilterCode] = React.useState(filters.code)
  const [filterName, setFilterName] = React.useState(filters.name)
  const [filterLevel, setFilterLevel] = React.useState(filters.level)
  const [filterGroup, setFilterGroup] = React.useState(filters.groups)
  const [onlyPostable, setOnlyPostable] = React.useState(filters.only_postable)
  const [perPage, setPerPage] = React.useState(String(filters.per_page))

  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [editingCoa, setEditingCoa] = React.useState<CoaRow | null>(null)
  const [deletingCoa, setDeletingCoa] = React.useState<CoaRow | null>(null)
  const [isDeleting, setIsDeleting] = React.useState(false)

  // Async parent search & next-code preview state
  const [parentQuery, setParentQuery] = React.useState("")
  const [parentOptions, setParentOptions] = React.useState<ParentOption[]>([])
  const [loadingParents, setLoadingParents] = React.useState(false)
  const [selectedParentLevel, setSelectedParentLevel] = React.useState<number>(0)
  const [nextCodePreview, setNextCodePreview] = React.useState<string>("")
  const [loadingNextCode, setLoadingNextCode] = React.useState(false)

  React.useEffect(() => {
    setFilterId(filters.id)
    setFilterCode(filters.code)
    setFilterName(filters.name)
    setFilterLevel(filters.level)
    setFilterGroup(filters.groups)
    setOnlyPostable(filters.only_postable)
    setPerPage(String(filters.per_page))
  }, [filters])

  const groupedJournalTypes = React.useMemo(() => {
    const map = new Map<string, JournalTypeOption[]>()
    for (const item of catalog.journal_types) {
      const list = map.get(item.category) ?? []
      list.push(item)
      map.set(item.category, list)
    }
    return Array.from(map.entries())
  }, [catalog.journal_types])

  const activeCompany = React.useMemo(
    () => companies.find((c) => c.id === activeCompanyId) ?? null,
    [companies, activeCompanyId]
  )

  const form = useForm({
    company_id: activeCompanyId ? String(activeCompanyId) : "",
    parent_id: "",
    use_manual_code: false,
    code: "",
    name: "",
    journal_type: "kas_setara_kas",
    normal_balance: "D",
    groups: "neraca",
    beginning_balance_debit: "",
    beginning_balance_credit: "",
    beginning_balance_date: new Date().toISOString().slice(0, 10),
    description: "",
    is_active: true,
  })

  const targetLevel = editingCoa
    ? form.data.parent_id
      ? selectedParentLevel > 0
        ? selectedParentLevel + 1
        : editingCoa.level
      : 1
    : form.data.parent_id
      ? selectedParentLevel + 1
      : 1

  const fetchParents = React.useCallback(
    async (queryText: string, excludeId?: number) => {
      if (!activeCompanyId) return
      setLoadingParents(true)
      try {
        const params = new URLSearchParams({
          company_id: String(activeCompanyId),
          q: queryText,
        })
        if (excludeId) {
          params.set("exclude_id", String(excludeId))
        }
        const response = await fetch(`/accounting/coa/parents?${params.toString()}`, {
          headers: { Accept: "application/json" },
        })
        if (response.ok) {
          const payload = (await response.json()) as { items: ParentOption[] }
          setParentOptions(payload.items ?? [])
        }
      } finally {
        setLoadingParents(false)
      }
    },
    [activeCompanyId]
  )

  const fetchNextCode = React.useCallback(
    async (parentIdValue: string) => {
      if (!activeCompanyId) return
      setLoadingNextCode(true)
      try {
        const params = new URLSearchParams({
          company_id: String(activeCompanyId),
        })
        if (parentIdValue) {
          params.set("parent_id", parentIdValue)
        }
        const response = await fetch(`/accounting/coa/next-code?${params.toString()}`, {
          headers: { Accept: "application/json" },
        })
        if (response.ok) {
          const payload = (await response.json()) as {
            full_code: string
            level: number
          }
          setNextCodePreview(payload.full_code)
          setSelectedParentLevel(payload.level - 1)
        }
      } finally {
        setLoadingNextCode(false)
      }
    },
    [activeCompanyId]
  )

  React.useEffect(() => {
    if (!dialogOpen) return
    const timer = window.setTimeout(() => {
      void fetchParents(parentQuery, editingCoa?.id)
    }, 200)
    return () => window.clearTimeout(timer)
  }, [dialogOpen, parentQuery, editingCoa?.id, fetchParents])

  const visitWithParams = (overrides: Record<string, string | number | boolean | undefined>) => {
    const query: Record<string, string> = {}
    const merged: Record<string, string | number | boolean | undefined> = {
      company_id: activeCompanyId ? String(activeCompanyId) : "",
      id: filterId,
      code: filterCode,
      name: filterName,
      level: filterLevel,
      groups: filterGroup,
      only_postable: onlyPostable ? "1" : "",
      per_page: perPage,
      ...overrides,
    }

    for (const [key, val] of Object.entries(merged)) {
      if (val !== undefined && val !== "" && val !== false) {
        query[key] = String(val)
      }
    }

    router.get("/accounting/coa", query, {
      preserveState: true,
      preserveScroll: true,
      replace: true,
    })
  }

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    visitWithParams({ page: 1 })
  }

  const handleResetFilters = () => {
    setFilterId("")
    setFilterCode("")
    setFilterName("")
    setFilterLevel("")
    setFilterGroup("")
    setOnlyPostable(false)
    visitWithParams({
      id: "",
      code: "",
      name: "",
      level: "",
      groups: "",
      only_postable: "",
      page: 1,
    })
  }

  const handleSwitchCompany = (companyId: number) => {
    router.get(
      "/accounting/coa",
      { company_id: companyId, per_page: perPage },
      { preserveState: false }
    )
  }

  const openCreate = () => {
    setEditingCoa(null)
    setParentQuery("")
    setSelectedParentLevel(0)
    setNextCodePreview("")
    form.clearErrors()
    form.setData({
      company_id: activeCompanyId ? String(activeCompanyId) : "",
      parent_id: "",
      use_manual_code: false,
      code: "",
      name: "",
      journal_type: "kas_setara_kas",
      normal_balance: "D",
      groups: "neraca",
      beginning_balance_debit: "",
      beginning_balance_credit: "",
      beginning_balance_date: new Date().toISOString().slice(0, 10),
      description: "",
      is_active: true,
    })
    setDialogOpen(true)
    void fetchNextCode("")
  }

  const openEdit = (coa: CoaRow) => {
    setEditingCoa(coa)
    setParentQuery("")
    setSelectedParentLevel(Math.max(0, coa.level - 1))
    setNextCodePreview(coa.code)
    form.clearErrors()
    form.setData({
      company_id: String(coa.company_id),
      parent_id: coa.parent_id ? String(coa.parent_id) : "",
      use_manual_code: false,
      code: coa.code_segment,
      name: coa.name,
      journal_type: coa.journal_type,
      normal_balance: coa.normal_balance,
      groups: coa.groups,
      beginning_balance_debit:
        Number(coa.beginning_balance_debit) > 0
          ? coa.beginning_balance_debit
          : "",
      beginning_balance_credit:
        Number(coa.beginning_balance_credit) > 0
          ? coa.beginning_balance_credit
          : "",
      beginning_balance_date:
        coa.beginning_balance_date ?? new Date().toISOString().slice(0, 10),
      description: coa.description ?? "",
      is_active: coa.is_active,
    })
    setDialogOpen(true)
  }

  const handleJournalTypeChange = (value: string) => {
    const found = catalog.journal_types.find((item) => item.value === value)
    form.setData((prev) => ({
      ...prev,
      journal_type: value,
      normal_balance: found ? found.default_normal_balance : prev.normal_balance,
      groups: found ? found.default_group : prev.groups,
    }))
  }

  const handleParentChange = (parentIdValue: string) => {
    const found = parentOptions.find((item) => String(item.id) === parentIdValue)
    setSelectedParentLevel(found ? found.level : 0)

    form.setData((prev) => ({
      ...prev,
      parent_id: parentIdValue,
      journal_type: found && !editingCoa ? found.journal_type : prev.journal_type,
      normal_balance:
        found && !editingCoa ? found.normal_balance : prev.normal_balance,
      groups: found && !editingCoa ? found.groups : prev.groups,
    }))

    void fetchNextCode(parentIdValue)
  }

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()

    form.transform((data) => ({
      ...data,
      company_id: Number(data.company_id),
      parent_id: data.parent_id ? Number(data.parent_id) : null,
    }))

    if (editingCoa) {
      form.put(`/accounting/coa/${editingCoa.id}`, {
        preserveScroll: true,
        onSuccess: () => {
          setDialogOpen(false)
          setEditingCoa(null)
        },
      })
    } else {
      form.post("/accounting/coa", {
        preserveScroll: true,
        onSuccess: () => {
          setDialogOpen(false)
        },
      })
    }
  }

  const handleMove = (coa: CoaRow, direction: "up" | "down") => {
    router.patch(
      `/accounting/coa/${coa.id}/move`,
      { direction },
      { preserveScroll: true }
    )
  }

  const confirmDelete = () => {
    if (!deletingCoa) return
    setIsDeleting(true)
    router.delete(`/accounting/coa/${deletingCoa.id}`, {
      preserveScroll: true,
      onFinish: () => {
        setIsDeleting(false)
        setDeletingCoa(null)
      },
    })
  }

  return (
    <AppLayout title="Perkiraan (COA)">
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

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="text-muted-foreground">
              Total:{" "}
              <strong className="font-mono tabular-nums text-foreground">
                {summary.total_accounts.toLocaleString("id-ID")}
              </strong>{" "}
              (Lv 5:{" "}
              <strong className="font-mono tabular-nums text-foreground">
                {summary.total_level5.toLocaleString("id-ID")}
              </strong>
              )
            </span>
            {summary.is_balanced ? (
              <Badge className="gap-1 bg-[#159c9b] text-white hover:bg-[#159c9b]">
                <CheckCircle2Icon aria-hidden="true" className="size-3" />
                Saldo Awal Balance
              </Badge>
            ) : (
              <Badge variant="destructive" className="gap-1">
                <AlertTriangleIcon aria-hidden="true" className="size-3" />
                Selisih Saldo Awal: {formatIdr(summary.difference)}
              </Badge>
            )}
          </div>
        </div>

        {duplicateCodes.length > 0 && (
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/50 bg-amber-50/80 px-4 py-2.5 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
            <AlertTriangleIcon
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400"
            />
            <div>
              <strong>Info Data Legacy:</strong> Ditemukan{" "}
              {duplicateCodes.length} kode COA duplikat historis pada{" "}
              {activeCompany?.name} (
              <span className="font-mono">{duplicateCodes.join(", ")}</span>).
              Data tetap dipertahankan untuk rekonsiliasi legacy; input baru di
              KITA tetap dicegah agar tidak duplikat.
            </div>
          </div>
        )}

        <Card className="border-border/80">
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-[#092f60] dark:text-[#edf5ff]">
                Daftar Perkiraan (COA) {activeCompany ? `— ${activeCompany.name}` : ""}
              </CardTitle>
              <CardDescription>
                Hierarki akun 5 level terurut sesuai struktur Neraca & Laba/Rugi
                pada aplikasi acc.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {canManage && activeCompanyId && (
                <Button type="button" onClick={openCreate}>
                  <PlusIcon aria-hidden="true" className="mr-1.5 size-4" />
                  Tambah Perkiraan
                </Button>
              )}
              {activeCompanyId && (
                <a
                  href={`/accounting/coa/export?company_id=${activeCompanyId}`}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted"
                >
                  <DownloadIcon aria-hidden="true" className="size-4" />
                  Export Excel
                </a>
              )}
              {activeCompanyId && (
                <Link
                  href={`/accounting/beginning-balances?company_id=${activeCompanyId}`}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#159c9b]/40 bg-[#159c9b]/10 px-3 text-sm font-medium text-[#0f7473] transition-colors hover:bg-[#159c9b]/20 dark:text-[#4dd0cf]"
                >
                  <ScaleIcon aria-hidden="true" className="size-4" />
                  Saldo Awal
                </Link>
              )}
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            {/* Filter Bar - penempatan persis acc (ID, Kode, Nama, Level, Post, Cari) */}
            <form
              onSubmit={handleSearchSubmit}
              className="rounded-xl border border-border/80 bg-muted/35 p-3"
            >
              <div className="grid grid-cols-2 gap-2.5 md:grid-cols-12">
                <div className="md:col-span-1">
                  <Input
                    value={filterId}
                    onChange={(e) => setFilterId(e.target.value)}
                    placeholder="ID.."
                    aria-label="Filter ID"
                    className="h-9 bg-background font-mono text-xs"
                  />
                </div>
                <div className="md:col-span-2">
                  <Input
                    value={filterCode}
                    onChange={(e) => setFilterCode(e.target.value)}
                    placeholder="Kode.."
                    aria-label="Filter Kode"
                    className="h-9 bg-background font-mono text-xs"
                  />
                </div>
                <div className="col-span-2 md:col-span-3">
                  <Input
                    value={filterName}
                    onChange={(e) => setFilterName(e.target.value)}
                    placeholder="Nama perkiraan.."
                    aria-label="Filter Nama"
                    className="h-9 bg-background text-sm"
                  />
                </div>
                <div className="md:col-span-2">
                  <NativeSelect
                    value={filterLevel}
                    onChange={(e) => setFilterLevel(e.target.value)}
                    aria-label="Filter Level"
                    className="h-9 bg-background text-xs"
                  >
                    <option value="">Semua Level</option>
                    <option value="1">Level 1 — Header</option>
                    <option value="2">Level 2 — Sub Header</option>
                    <option value="3">Level 3 — Kategori</option>
                    <option value="4">Level 4 — Kelompok</option>
                    <option value="5">Level 5 — Transaksi</option>
                  </NativeSelect>
                </div>
                <div className="md:col-span-2">
                  <NativeSelect
                    value={filterGroup}
                    onChange={(e) => setFilterGroup(e.target.value)}
                    aria-label="Filter Post"
                    className="h-9 bg-background text-xs"
                  >
                    <option value="">Semua Post</option>
                    <option value="neraca">Neraca</option>
                    <option value="laba-rugi">Laba/Rugi</option>
                  </NativeSelect>
                </div>
                <div className="col-span-2 flex items-center gap-1.5 md:col-span-2">
                  <Button type="submit" size="sm" className="h-9 flex-1">
                    <SearchIcon aria-hidden="true" className="mr-1 size-3.5" />
                    Cari
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    className="h-9 w-9 shrink-0"
                    onClick={handleResetFilters}
                    aria-label="Reset filter"
                  >
                    <RotateCcwIcon aria-hidden="true" className="size-3.5" />
                  </Button>
                </div>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-2.5 text-xs">
                <label className="inline-flex cursor-pointer items-center gap-2 text-muted-foreground">
                  <Checkbox
                    checked={onlyPostable}
                    onCheckedChange={(checked) => {
                      const next = Boolean(checked)
                      setOnlyPostable(next)
                      visitWithParams({ only_postable: next ? "1" : "", page: 1 })
                    }}
                  />
                  <span>Tampilkan khusus Akun Transaksi (Level 5)</span>
                </label>

                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground">Baris/halaman:</span>
                  <NativeSelect
                    value={perPage}
                    onChange={(e) => {
                      const next = e.target.value
                      setPerPage(next)
                      visitWithParams({ per_page: next, page: 1 })
                    }}
                    aria-label="Jumlah baris per halaman"
                    className="h-7 w-20 bg-background text-xs"
                  >
                    <option value="15">15</option>
                    <option value="25">25</option>
                    <option value="50">50</option>
                    <option value="100">100</option>
                  </NativeSelect>
                </div>
              </div>
            </form>

            {/* Tabel COA — 11 kolom urut persis acc */}
            <div className="overflow-x-auto rounded-lg border border-border/80">
              <Table>
                <TableHeader>
                  <TableRow className="bg-[#092f60] text-white hover:bg-[#092f60] dark:bg-[#132944]">
                    <TableHead className="w-16 text-center text-xs font-semibold text-white">
                      ID
                    </TableHead>
                    <TableHead className="min-w-[260px] text-xs font-semibold text-white">
                      Nama
                    </TableHead>
                    <TableHead className="w-16 text-center text-xs font-semibold text-white">
                      Level
                    </TableHead>
                    <TableHead className="w-20 text-center text-xs font-semibold text-white">
                      Transaksi
                    </TableHead>
                    <TableHead className="min-w-[150px] text-center text-xs font-semibold text-white">
                      Jenis Jurnal
                    </TableHead>
                    <TableHead className="w-24 text-center text-xs font-semibold text-white">
                      Saldo Normal
                    </TableHead>
                    <TableHead className="w-24 text-center text-xs font-semibold text-white">
                      Post
                    </TableHead>
                    <TableHead className="min-w-[140px] text-right text-xs font-semibold text-white">
                      Saldo Awal-Debet
                    </TableHead>
                    <TableHead className="min-w-[140px] text-right text-xs font-semibold text-white">
                      Saldo Awal-Credit
                    </TableHead>
                    <TableHead className="w-20 text-center text-xs font-semibold text-white">
                      Posisi
                    </TableHead>
                    <TableHead className="w-24 text-center text-xs font-semibold text-white">
                      Aksi
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {accounts.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={11}
                        className="py-10 text-center text-sm text-muted-foreground"
                      >
                        Tidak ada data perkiraan yang cocok dengan filter.
                      </TableCell>
                    </TableRow>
                  ) : (
                    accounts.map((coa) => {
                      const indentPadding = Math.max(0, (coa.level - 1) * 14)
                      return (
                        <TableRow
                          key={coa.id}
                          className={LEVEL_ROW_STYLES[coa.level] ?? ""}
                        >
                          <TableCell className="text-center font-mono text-xs">
                            <div className="font-semibold text-foreground">
                              {coa.id}
                            </div>
                            {coa.legacy_id !== null && (
                              <div
                                className="text-[10px] text-muted-foreground"
                                title="ID Legacy acc"
                              >
                                L:{coa.legacy_id}
                              </div>
                            )}
                          </TableCell>

                          <TableCell>
                            <div style={{ paddingLeft: `${indentPadding}px` }}>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`font-mono text-xs ${
                                    coa.level === 5
                                      ? "font-bold text-[#092f60] dark:text-[#6db8f7]"
                                      : "italic text-muted-foreground"
                                  }`}
                                >
                                  {coa.code}
                                </span>
                                {coa.is_contra && (
                                  <Badge
                                    variant="outline"
                                    className="h-4 border-rose-400/60 px-1.5 text-[10px] text-rose-700 dark:text-rose-300"
                                  >
                                    Kontra
                                  </Badge>
                                )}
                                {coa.is_duplicate_code && (
                                  <Badge
                                    variant="outline"
                                    className="h-4 border-amber-500/70 px-1.5 text-[10px] text-amber-700 dark:text-amber-300"
                                  >
                                    Duplikat Legacy
                                  </Badge>
                                )}
                              </div>
                              <div className="mt-0.5 text-sm text-foreground">
                                {coa.name}
                              </div>
                            </div>
                          </TableCell>

                          <TableCell className="text-center">
                            <Badge
                              className={`min-w-7 justify-center rounded-full px-2 text-xs ${
                                LEVEL_BADGE_STYLES[coa.level] ?? ""
                              }`}
                            >
                              {coa.level}
                            </Badge>
                          </TableCell>

                          <TableCell className="text-center">
                            {coa.is_postable ? (
                              <CheckIcon
                                aria-label="Akun transaksi"
                                className="mx-auto size-4 text-[#159c9b]"
                              />
                            ) : (
                              <span className="text-xs text-muted-foreground">-</span>
                            )}
                          </TableCell>

                          <TableCell className="text-center text-xs text-foreground">
                            {coa.journal_type_label}
                          </TableCell>

                          <TableCell className="text-center">
                            <Badge
                              variant="outline"
                              className={
                                coa.normal_balance === "D"
                                  ? "border-[#07539a]/40 text-[#07539a] dark:text-[#6db8f7]"
                                  : "border-amber-600/40 text-amber-700 dark:text-amber-300"
                              }
                            >
                              {coa.normal_balance === "D" ? "Debit" : "Kredit"}
                            </Badge>
                          </TableCell>

                          <TableCell className="text-center text-xs text-foreground">
                            {coa.groups === "neraca" ? "Neraca" : "Laba/Rugi"}
                          </TableCell>

                          <TableCell className="text-right font-mono text-xs font-medium tabular-nums text-foreground">
                            {formatIdrOrDash(coa.beginning_balance_debit)}
                          </TableCell>

                          <TableCell className="text-right font-mono text-xs font-medium tabular-nums text-foreground">
                            {formatIdrOrDash(coa.beginning_balance_credit)}
                          </TableCell>

                          <TableCell className="text-center">
                            {canManage && coa.level >= 4 ? (
                              <div className="inline-flex items-center gap-0.5">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  onClick={() => handleMove(coa, "up")}
                                  aria-label={`Geser atas ${coa.code}`}
                                  className="h-7 w-7"
                                >
                                  <ArrowUpIcon aria-hidden="true" className="size-3.5" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  onClick={() => handleMove(coa, "down")}
                                  aria-label={`Geser bawah ${coa.code}`}
                                  className="h-7 w-7"
                                >
                                  <ArrowDownIcon aria-hidden="true" className="size-3.5" />
                                </Button>
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground">-</span>
                            )}
                          </TableCell>

                          <TableCell className="text-center">
                            {canManage ? (
                              <div className="inline-flex items-center gap-1">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="icon-sm"
                                  onClick={() => openEdit(coa)}
                                  aria-label={`Edit perkiraan ${coa.code}`}
                                >
                                  <PencilIcon aria-hidden="true" className="size-3.5" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="destructive"
                                  size="icon-sm"
                                  onClick={() => setDeletingCoa(coa)}
                                  aria-label={`Hapus perkiraan ${coa.code}`}
                                >
                                  <Trash2Icon aria-hidden="true" className="size-3.5" />
                                </Button>
                              </div>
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

            {/* Server-side Pagination */}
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
                perkiraan (Halaman {pagination.current_page} /{" "}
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

      {/* Dialog Tambah / Edit Perkiraan (urutan field persis acc) */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editingCoa
                ? `Edit Perkiraan (${editingCoa.code})`
                : `Tambah Perkiraan — ${activeCompany?.code ?? ""}`}
            </DialogTitle>
            <DialogDescription>
              Penempatan field mengikuti formulir Perkiraan (COA) acc. Akun
              transaksi aktif otomatis pada Level 5.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Baris 1: Jenis Jurnal, Saldo Normal, Post */}
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="coa-journal-type">Jenis Jurnal</Label>
                <NativeSelect
                  id="coa-journal-type"
                  value={form.data.journal_type}
                  onChange={(e) => handleJournalTypeChange(e.target.value)}
                >
                  {groupedJournalTypes.map(([category, items]) => (
                    <optgroup key={category} label={category}>
                      {items.map((item) => (
                        <option key={item.value} value={item.value}>
                          {item.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </NativeSelect>
                {form.errors.journal_type && (
                  <p className="text-xs text-destructive">
                    {form.errors.journal_type}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="coa-normal-balance">Saldo Normal</Label>
                <NativeSelect
                  id="coa-normal-balance"
                  value={form.data.normal_balance}
                  onChange={(e) => form.setData("normal_balance", e.target.value)}
                >
                  {catalog.normal_balances.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </NativeSelect>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="coa-groups">Post</Label>
                <NativeSelect
                  id="coa-groups"
                  value={form.data.groups}
                  onChange={(e) => form.setData("groups", e.target.value)}
                >
                  {catalog.post_groups.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </div>

            {/* Baris 2: Kelompok (Parent) searchable */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="coa-parent">Kelompok (Induk Level 1–4)</Label>
                <Badge variant="outline" className="text-[11px]">
                  Target: Level {targetLevel}
                  {targetLevel === 5 ? " (Transaksi)" : " (Header)"}
                </Badge>
              </div>
              <Input
                value={parentQuery}
                onChange={(e) => setParentQuery(e.target.value)}
                placeholder="Ketik kode atau nama kelompok untuk memfilter daftar induk..."
                className="h-8 text-xs"
              />
              <NativeSelect
                id="coa-parent"
                value={form.data.parent_id}
                onChange={(e) => handleParentChange(e.target.value)}
              >
                <option value="">
                  — Tanpa Induk (Level 1 — Header Utama) —
                </option>
                {editingCoa?.parent_id &&
                  editingCoa.parent_label &&
                  !parentOptions.some((p) => p.id === editingCoa.parent_id) && (
                    <option value={String(editingCoa.parent_id)}>
                      {editingCoa.parent_label}
                    </option>
                  )}
                {parentOptions.map((item) => (
                  <option key={item.id} value={String(item.id)}>
                    [Lv {item.level}] {item.label}
                  </option>
                ))}
              </NativeSelect>
              {loadingParents && (
                <p className="text-[11px] text-muted-foreground">
                  Memuat daftar kelompok...
                </p>
              )}
              {form.errors.parent_id && (
                <p className="text-xs text-destructive">{form.errors.parent_id}</p>
              )}
            </div>

            {/* Baris 3: Kode Otomatis / Manual */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="coa-code">Kode Perkiraan</Label>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                  <Checkbox
                    checked={form.data.use_manual_code}
                    onCheckedChange={(checked) =>
                      form.setData("use_manual_code", Boolean(checked))
                    }
                  />
                  <span>Centang bila menggunakan Kode Manual</span>
                </label>
              </div>

              {form.data.use_manual_code ? (
                <Input
                  id="coa-code"
                  value={form.data.code}
                  onChange={(e) => form.setData("code", e.target.value)}
                  placeholder="Isi segmen (mis. 0009) atau kode lengkap (mis. 1.10.1.01.0009)"
                  className="font-mono"
                />
              ) : (
                <div className="flex h-9 items-center justify-between rounded-lg border border-input bg-muted/40 px-3 font-mono text-sm">
                  <span className="font-semibold text-[#092f60] dark:text-[#6db8f7]">
                    {loadingNextCode
                      ? "Menghitung kode..."
                      : nextCodePreview || "Otomatis saat disimpan"}
                  </span>
                  <span className="text-[11px] font-sans text-muted-foreground">
                    Kode Otomatis
                  </span>
                </div>
              )}
              {form.errors.code && (
                <p className="text-xs text-destructive">{form.errors.code}</p>
              )}
            </div>

            {/* Baris 4: Nama Perkiraan */}
            <div className="space-y-1.5">
              <Label htmlFor="coa-name">Nama Perkiraan</Label>
              <Input
                id="coa-name"
                value={form.data.name}
                onChange={(e) => form.setData("name", e.target.value)}
                placeholder="Contoh: Kas Kecil - Surabaya"
                required
              />
              {form.errors.name && (
                <p className="text-xs text-destructive">{form.errors.name}</p>
              )}
            </div>

            {/* Baris 5: Saldo Awal (tampil saat target Level 5) */}
            {targetLevel === 5 && (
              <div className="rounded-lg border border-border/80 bg-muted/30 p-3 space-y-3">
                <div className="text-xs font-semibold text-foreground">
                  Saldo Awal (Khusus Level 5)
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1">
                    <Label htmlFor="coa-bb-debit" className="text-xs">
                      Saldo Awal Debit
                    </Label>
                    <Input
                      id="coa-bb-debit"
                      value={form.data.beginning_balance_debit}
                      onChange={(e) =>
                        form.setData("beginning_balance_debit", e.target.value)
                      }
                      placeholder="0.00"
                      className="font-mono tabular-nums"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="coa-bb-credit" className="text-xs">
                      Saldo Awal Kredit
                    </Label>
                    <Input
                      id="coa-bb-credit"
                      value={form.data.beginning_balance_credit}
                      onChange={(e) =>
                        form.setData("beginning_balance_credit", e.target.value)
                      }
                      placeholder="0.00"
                      className="font-mono tabular-nums"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="coa-bb-date" className="text-xs">
                      Per Tanggal
                    </Label>
                    <Input
                      id="coa-bb-date"
                      type="date"
                      value={form.data.beginning_balance_date}
                      onChange={(e) =>
                        form.setData("beginning_balance_date", e.target.value)
                      }
                    />
                  </div>
                </div>
                {form.errors.beginning_balance_debit && (
                  <p className="text-xs text-destructive">
                    {form.errors.beginning_balance_debit}
                  </p>
                )}
              </div>
            )}

            <div className="flex items-center justify-between rounded-lg border border-border/70 px-3 py-2">
              <div>
                <div className="text-sm font-medium">Status Aktif</div>
                <div className="text-xs text-muted-foreground">
                  Akun aktif dapat dipilih saat input jurnal.
                </div>
              </div>
              <Switch
                checked={form.data.is_active}
                onCheckedChange={(checked) => form.setData("is_active", checked)}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={form.processing}>
                {form.processing ? "Menyimpan..." : "Simpan"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Konfirmasi Hapus */}
      <AlertDialog
        open={Boolean(deletingCoa)}
        onOpenChange={(open) => {
          if (!open) setDeletingCoa(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Perkiraan?</AlertDialogTitle>
            <AlertDialogDescription>
              Anda akan menghapus perkiraan{" "}
              <strong className="font-mono">{deletingCoa?.code}</strong> (
              {deletingCoa?.name}). Penghapusan ditolak otomatis jika akun masih
              memiliki sub-akun di bawahnya.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              disabled={isDeleting}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {isDeleting ? "Menghapus..." : "Hapus"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppLayout>
  )
}
