import * as React from "react"
import { router, useForm } from "@inertiajs/react"
import { createColumnHelper } from "@tanstack/react-table"
import { PencilIcon, PlusIcon, Trash2Icon } from "lucide-react"

import {
  DataTable,
  type DataTableFeatures,
} from "@/components/data-table/data-table"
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
import { AppLayout } from "@/layouts/app-layout"

interface BankAccountRow {
  id: number
  company_id: number
  company_code: string
  company_name: string
  branch_id: number | null
  branch_name: string | null
  code: string
  account_type: string
  bank_name: string
  account_number: string | null
  account_holder: string
  currency: string
  is_active: boolean
}

interface CompanyOption {
  id: number
  code: string
  name: string
  legal_name: string
}

interface BranchOption {
  id: number
  company_id: number
  code: string
  name: string
}

interface BankAccountsIndexProps {
  bankAccounts: BankAccountRow[]
  companies: CompanyOption[]
  branches: BranchOption[]
  canManage: boolean
}

const ACCOUNT_TYPE_LABELS: Record<string, string> = {
  bank: "Bank",
  cash: "Kas Operasional",
  petty_cash: "Petty Cash",
}

const columnHelper = createColumnHelper<DataTableFeatures, BankAccountRow>()

export default function BankAccountsIndexPage({
  bankAccounts,
  companies,
  branches,
  canManage,
}: BankAccountsIndexProps) {
  const [companyFilter, setCompanyFilter] = React.useState<string>("all")
  const [typeFilter, setTypeFilter] = React.useState<string>("all")
  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [editingAccount, setEditingAccount] =
    React.useState<BankAccountRow | null>(null)
  const [deletingAccount, setDeletingAccount] =
    React.useState<BankAccountRow | null>(null)
  const [isDeleting, setIsDeleting] = React.useState(false)

  const form = useForm({
    company_id: "",
    branch_id: "",
    code: "",
    account_type: "bank",
    bank_name: "",
    account_number: "",
    account_holder: "",
    currency: "IDR",
    is_active: true,
  })

  const filteredAccounts = React.useMemo(() => {
    return bankAccounts.filter((item) => {
      if (companyFilter !== "all" && String(item.company_id) !== companyFilter) {
        return false
      }
      if (typeFilter !== "all" && item.account_type !== typeFilter) {
        return false
      }
      return true
    })
  }, [bankAccounts, companyFilter, typeFilter])

  const filteredBranches = React.useMemo(() => {
    if (!form.data.company_id) return []
    return branches.filter((b) => String(b.company_id) === form.data.company_id)
  }, [branches, form.data.company_id])

  const openCreate = () => {
    setEditingAccount(null)
    form.clearErrors()
    form.setData({
      company_id: companies[0] ? String(companies[0].id) : "",
      branch_id: "",
      code: "",
      account_type: "bank",
      bank_name: "",
      account_number: "",
      account_holder: "",
      currency: "IDR",
      is_active: true,
    })
    setDialogOpen(true)
  }

  const openEdit = (account: BankAccountRow) => {
    setEditingAccount(account)
    form.clearErrors()
    form.setData({
      company_id: String(account.company_id),
      branch_id: account.branch_id ? String(account.branch_id) : "",
      code: account.code,
      account_type: account.account_type,
      bank_name: account.bank_name,
      account_number: account.account_number ?? "",
      account_holder: account.account_holder,
      currency: account.currency,
      is_active: account.is_active,
    })
    setDialogOpen(true)
  }

  const handleCompanyChange = (value: string) => {
    form.setData((prev) => ({
      ...prev,
      company_id: value,
      branch_id: "",
    }))
  }

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()

    form.transform((data) => ({
      ...data,
      company_id: Number(data.company_id),
      branch_id: data.branch_id ? Number(data.branch_id) : null,
    }))

    if (editingAccount) {
      form.put(`/master/bank-accounts/${editingAccount.id}`, {
        preserveScroll: true,
        onSuccess: () => {
          setDialogOpen(false)
          setEditingAccount(null)
        },
      })
    } else {
      form.post("/master/bank-accounts", {
        preserveScroll: true,
        onSuccess: () => {
          setDialogOpen(false)
        },
      })
    }
  }

  const confirmDelete = () => {
    if (!deletingAccount) return
    setIsDeleting(true)
    router.delete(`/master/bank-accounts/${deletingAccount.id}`, {
      preserveScroll: true,
      onFinish: () => {
        setIsDeleting(false)
        setDeletingAccount(null)
      },
    })
  }

  const columns = React.useMemo(
    () => [
      columnHelper.accessor("code", {
        header: "Kode",
        cell: ({ row }) => (
          <span className="font-mono text-xs font-semibold text-[#092f60] dark:text-[#edf5ff]">
            {row.original.code}
          </span>
        ),
      }),
      columnHelper.accessor("account_type", {
        header: "Tipe",
        cell: ({ row }) => (
          <Badge variant="secondary">
            {ACCOUNT_TYPE_LABELS[row.original.account_type] ??
              row.original.account_type}
          </Badge>
        ),
      }),
      columnHelper.accessor("bank_name", {
        header: "Nama Bank / Kas",
        cell: ({ row }) => (
          <div className="min-w-[160px]">
            <div className="font-medium text-foreground">
              {row.original.bank_name}
            </div>
            <div className="text-xs text-muted-foreground">
              {row.original.account_holder}
            </div>
          </div>
        ),
      }),
      columnHelper.accessor("account_number", {
        header: "No. Rekening",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-foreground">
            {row.original.account_number || "-"}
          </span>
        ),
      }),
      columnHelper.accessor("company_name", {
        header: "Perusahaan / Cabang",
        cell: ({ row }) => (
          <div className="text-xs">
            <div className="font-semibold text-foreground">
              {row.original.company_code}
            </div>
            <div className="text-muted-foreground">
              {row.original.branch_name || "Pusat / Semua Cabang"}
            </div>
          </div>
        ),
      }),
      columnHelper.accessor("currency", {
        header: "Mata Uang",
        cell: ({ row }) => (
          <span className="font-mono text-xs">{row.original.currency}</span>
        ),
      }),
      columnHelper.accessor("is_active", {
        header: "Status",
        cell: ({ row }) => (
          <Badge
            variant={row.original.is_active ? "default" : "outline"}
            className={
              row.original.is_active
                ? "bg-[#159c9b] text-white hover:bg-[#159c9b]"
                : "text-muted-foreground"
            }
          >
            {row.original.is_active ? "Aktif" : "Nonaktif"}
          </Badge>
        ),
      }),
      columnHelper.display({
        id: "actions",
        header: "Aksi",
        cell: ({ row }) => {
          if (!canManage) {
            return <span className="text-xs text-muted-foreground">-</span>
          }
          return (
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                onClick={() => openEdit(row.original)}
                aria-label={`Edit rekening ${row.original.bank_name}`}
              >
                <PencilIcon aria-hidden="true" className="size-3.5" />
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="icon-sm"
                onClick={() => setDeletingAccount(row.original)}
                aria-label={`Hapus rekening ${row.original.bank_name}`}
              >
                <Trash2Icon aria-hidden="true" className="size-3.5" />
              </Button>
            </div>
          )
        },
      }),
    ],
    [canManage]
  )

  return (
    <AppLayout title="Rekening Bank & Kas">
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-[#092f60] dark:text-[#edf5ff]">
              Master Rekening Bank & Kas
            </CardTitle>
            <CardDescription>
              Kelola rekening bank, kas operasional, dan petty cash per PT dan
              cabang untuk pembayaran serta auto-journal.
            </CardDescription>
          </div>
          {canManage && (
            <Button
              type="button"
              onClick={openCreate}
              disabled={companies.length === 0}
            >
              <PlusIcon aria-hidden="true" className="size-4" />
              <span>Tambah Rekening</span>
            </Button>
          )}
        </CardHeader>
        <CardContent>
          <DataTable
            tableKey="master-bank-accounts-table"
            columns={columns}
            data={filteredAccounts}
            searchPlaceholder="Cari kode, bank, nomor rekening, atau atas nama..."
            emptyMessage="Belum ada rekening bank atau kas terdaftar. Klik Tambah Rekening untuk mendaftarkan akun bank/kas perusahaan."
            toolbarActions={
              <div className="flex flex-wrap items-center gap-2">
                <NativeSelect
                  aria-label="Filter rekening berdasarkan perusahaan"
                  value={companyFilter}
                  onChange={(e) => setCompanyFilter(e.target.value)}
                  className="h-8 w-48 text-xs"
                >
                  <option value="all">Semua Perusahaan</option>
                  {companies.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.code} ({c.name})
                    </option>
                  ))}
                </NativeSelect>
                <NativeSelect
                  aria-label="Filter tipe rekening"
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  className="h-8 w-40 text-xs"
                >
                  <option value="all">Semua Tipe</option>
                  <option value="bank">Bank</option>
                  <option value="cash">Kas Operasional</option>
                  <option value="petty_cash">Petty Cash</option>
                </NativeSelect>
              </div>
            }
          />
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingAccount
                ? "Edit Rekening Bank / Kas"
                : "Tambah Rekening Bank / Kas"}
            </DialogTitle>
            <DialogDescription>
              Masukkan data rekening asli perusahaan yang dipakai untuk
              transaksi kas, bank, atau petty cash.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="bank-company">Perusahaan (PT)</Label>
                <NativeSelect
                  id="bank-company"
                  required
                  value={form.data.company_id}
                  onChange={(e) => handleCompanyChange(e.target.value)}
                  aria-invalid={Boolean(form.errors.company_id)}
                >
                  <option value="">Pilih perusahaan...</option>
                  {companies.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.code} ({c.name})
                    </option>
                  ))}
                </NativeSelect>
                {form.errors.company_id && (
                  <p className="text-xs text-destructive">
                    {form.errors.company_id}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="bank-branch">Cabang (opsional)</Label>
                <NativeSelect
                  id="bank-branch"
                  value={form.data.branch_id}
                  onChange={(e) => form.setData("branch_id", e.target.value)}
                  disabled={!form.data.company_id}
                  aria-invalid={Boolean(form.errors.branch_id)}
                >
                  <option value="">Pusat / Semua Cabang</option>
                  {filteredBranches.map((b) => (
                    <option key={b.id} value={String(b.id)}>
                      {b.code} ({b.name})
                    </option>
                  ))}
                </NativeSelect>
                {form.errors.branch_id && (
                  <p className="text-xs text-destructive">
                    {form.errors.branch_id}
                  </p>
                )}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="bank-code">Kode Akun</Label>
                <Input
                  id="bank-code"
                  required
                  value={form.data.code}
                  onChange={(e) =>
                    form.setData("code", e.target.value.toUpperCase())
                  }
                  placeholder="BCA-ART-01"
                  aria-invalid={Boolean(form.errors.code)}
                />
                {form.errors.code && (
                  <p className="text-xs text-destructive">{form.errors.code}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="bank-type">Tipe Akun</Label>
                <NativeSelect
                  id="bank-type"
                  value={form.data.account_type}
                  onChange={(e) => form.setData("account_type", e.target.value)}
                >
                  <option value="bank">Bank</option>
                  <option value="cash">Kas Operasional</option>
                  <option value="petty_cash">Petty Cash</option>
                </NativeSelect>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="bank-currency">Mata Uang</Label>
                <Input
                  id="bank-currency"
                  required
                  value={form.data.currency}
                  onChange={(e) =>
                    form.setData("currency", e.target.value.toUpperCase())
                  }
                  placeholder="IDR"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="bank-name">Nama Bank / Kas</Label>
                <Input
                  id="bank-name"
                  required
                  value={form.data.bank_name}
                  onChange={(e) => form.setData("bank_name", e.target.value)}
                  placeholder="Bank Central Asia (BCA)"
                  aria-invalid={Boolean(form.errors.bank_name)}
                />
                {form.errors.bank_name && (
                  <p className="text-xs text-destructive">
                    {form.errors.bank_name}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="bank-number">Nomor Rekening</Label>
                <Input
                  id="bank-number"
                  value={form.data.account_number}
                  onChange={(e) =>
                    form.setData("account_number", e.target.value)
                  }
                  placeholder="Kosongkan untuk akun kas tunai"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="bank-holder">Atas Nama</Label>
              <Input
                id="bank-holder"
                required
                value={form.data.account_holder}
                onChange={(e) => form.setData("account_holder", e.target.value)}
                placeholder="PT. Artama Sentosa Indonesia"
                aria-invalid={Boolean(form.errors.account_holder)}
              />
              {form.errors.account_holder && (
                <p className="text-xs text-destructive">
                  {form.errors.account_holder}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between rounded-lg border border-border/80 px-3 py-2.5">
              <div>
                <Label htmlFor="bank-active" className="text-sm font-medium">
                  Rekening Aktif
                </Label>
                <p className="text-xs text-muted-foreground">
                  Rekening aktif dapat dipakai untuk transaksi pembayaran dan
                  petty cash.
                </p>
              </div>
              <Switch
                id="bank-active"
                checked={form.data.is_active}
                onCheckedChange={(checked) =>
                  form.setData("is_active", Boolean(checked))
                }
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
                {form.processing ? "Menyimpan..." : "Simpan Rekening"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(deletingAccount)}
        onOpenChange={(open) => {
          if (!open) setDeletingAccount(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Rekening?</AlertDialogTitle>
            <AlertDialogDescription>
              Rekening{" "}
              <span className="font-semibold text-foreground">
                {deletingAccount?.bank_name}
              </span>{" "}
              ({deletingAccount?.code}) akan dihapus permanen.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              type="button"
              variant="destructive"
              disabled={isDeleting}
              onClick={confirmDelete}
            >
              {isDeleting ? "Menghapus..." : "Ya, Hapus"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppLayout>
  )
}
