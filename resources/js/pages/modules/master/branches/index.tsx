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
import { Textarea } from "@/components/ui/textarea"
import { AppLayout } from "@/layouts/app-layout"

interface BranchRow {
  id: number
  company_id: number
  company_code: string
  company_name: string
  legacy_id: number | null
  code: string
  name: string
  tax_mode: string
  phone: string | null
  email: string | null
  address: string | null
  is_active: boolean
  bank_accounts_count: number
}

interface CompanyOption {
  id: number
  code: string
  name: string
  legal_name: string
}

interface BranchesIndexProps {
  branches: BranchRow[]
  companies: CompanyOption[]
  canManage: boolean
}

const columnHelper = createColumnHelper<DataTableFeatures, BranchRow>()

export default function BranchesIndexPage({
  branches,
  companies,
  canManage,
}: BranchesIndexProps) {
  const [companyFilter, setCompanyFilter] = React.useState<string>("all")
  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [editingBranch, setEditingBranch] = React.useState<BranchRow | null>(
    null
  )
  const [deletingBranch, setDeletingBranch] = React.useState<BranchRow | null>(
    null
  )
  const [isDeleting, setIsDeleting] = React.useState(false)

  const form = useForm({
    company_id: "",
    code: "",
    name: "",
    tax_mode: "tax",
    phone: "",
    email: "",
    address: "",
    is_active: true,
  })

  const filteredBranches = React.useMemo(() => {
    if (companyFilter === "all") return branches
    return branches.filter((b) => String(b.company_id) === companyFilter)
  }, [branches, companyFilter])

  const openCreate = () => {
    setEditingBranch(null)
    form.clearErrors()
    form.setData({
      company_id: companies[0] ? String(companies[0].id) : "",
      code: "",
      name: "",
      tax_mode: "tax",
      phone: "",
      email: "",
      address: "",
      is_active: true,
    })
    setDialogOpen(true)
  }

  const openEdit = (branch: BranchRow) => {
    setEditingBranch(branch)
    form.clearErrors()
    form.setData({
      company_id: String(branch.company_id),
      code: branch.code,
      name: branch.name,
      tax_mode: branch.tax_mode,
      phone: branch.phone ?? "",
      email: branch.email ?? "",
      address: branch.address ?? "",
      is_active: branch.is_active,
    })
    setDialogOpen(true)
  }

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()

    form.transform((data) => ({
      ...data,
      company_id: Number(data.company_id),
    }))

    if (editingBranch) {
      form.put(`/master/branches/${editingBranch.id}`, {
        preserveScroll: true,
        onSuccess: () => {
          setDialogOpen(false)
          setEditingBranch(null)
        },
      })
    } else {
      form.post("/master/branches", {
        preserveScroll: true,
        onSuccess: () => {
          setDialogOpen(false)
        },
      })
    }
  }

  const confirmDelete = () => {
    if (!deletingBranch) return
    setIsDeleting(true)
    router.delete(`/master/branches/${deletingBranch.id}`, {
      preserveScroll: true,
      onFinish: () => {
        setIsDeleting(false)
        setDeletingBranch(null)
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
      columnHelper.accessor("name", {
        header: "Nama Cabang",
        cell: ({ row }) => (
          <div className="min-w-[160px]">
            <div className="font-medium text-foreground">
              {row.original.name}
            </div>
            {row.original.legacy_id && (
              <div className="text-[11px] text-muted-foreground">
                Legacy ID: #{row.original.legacy_id}
              </div>
            )}
          </div>
        ),
      }),
      columnHelper.accessor("company_name", {
        header: "Perusahaan",
        cell: ({ row }) => (
          <div className="text-xs">
            <span className="font-semibold text-foreground">
              {row.original.company_code}
            </span>
            <div className="text-muted-foreground">
              {row.original.company_name}
            </div>
          </div>
        ),
      }),
      columnHelper.accessor("tax_mode", {
        header: "Mode Pajak",
        cell: ({ row }) => (
          <Badge variant={row.original.tax_mode === "tax" ? "secondary" : "outline"}>
            {row.original.tax_mode === "tax" ? "Pajak" : "Non-Pajak"}
          </Badge>
        ),
      }),
      columnHelper.accessor("phone", {
        header: "Kontak",
        cell: ({ row }) => (
          <div className="text-xs text-muted-foreground">
            <div>{row.original.phone || "-"}</div>
            {row.original.email && <div>{row.original.email}</div>}
          </div>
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
                aria-label={`Edit cabang ${row.original.name}`}
              >
                <PencilIcon aria-hidden="true" className="size-3.5" />
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="icon-sm"
                onClick={() => setDeletingBranch(row.original)}
                aria-label={`Hapus cabang ${row.original.name}`}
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
    <AppLayout title="Cabang">
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-[#092f60] dark:text-[#edf5ff]">
              Master Cabang
            </CardTitle>
            <CardDescription>
              Kelola cabang operasional tiap PT beserta klasifikasi Pajak atau
              Non-Pajak.
            </CardDescription>
          </div>
          {canManage && (
            <Button
              type="button"
              onClick={openCreate}
              disabled={companies.length === 0}
            >
              <PlusIcon aria-hidden="true" className="size-4" />
              <span>Tambah Cabang</span>
            </Button>
          )}
        </CardHeader>
        <CardContent>
          <DataTable
            tableKey="master-branches-table"
            columns={columns}
            data={filteredBranches}
            searchPlaceholder="Cari kode atau nama cabang..."
            emptyMessage="Belum ada cabang untuk filter ini. Pilih perusahaan lain atau klik Tambah Cabang."
            toolbarActions={
              <NativeSelect
                aria-label="Filter cabang berdasarkan perusahaan"
                value={companyFilter}
                onChange={(e) => setCompanyFilter(e.target.value)}
                className="h-8 w-52 text-xs"
              >
                <option value="all">Semua Perusahaan</option>
                {companies.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.code} ({c.name})
                  </option>
                ))}
              </NativeSelect>
            }
          />
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingBranch ? "Edit Cabang" : "Tambah Cabang Baru"}
            </DialogTitle>
            <DialogDescription>
              Hubungkan cabang ke entitas PT induk dan tentukan mode pajaknya.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="branch-company">Perusahaan (PT)</Label>
              <NativeSelect
                id="branch-company"
                required
                value={form.data.company_id}
                onChange={(e) => form.setData("company_id", e.target.value)}
                aria-invalid={Boolean(form.errors.company_id)}
              >
                <option value="">Pilih perusahaan...</option>
                {companies.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.code} ({c.legal_name})
                  </option>
                ))}
              </NativeSelect>
              {form.errors.company_id && (
                <p className="text-xs text-destructive">
                  {form.errors.company_id}
                </p>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="branch-code">Kode Cabang</Label>
                <Input
                  id="branch-code"
                  required
                  value={form.data.code}
                  onChange={(e) =>
                    form.setData("code", e.target.value.toUpperCase())
                  }
                  placeholder="ARSBY"
                  aria-invalid={Boolean(form.errors.code)}
                />
                {form.errors.code && (
                  <p className="text-xs text-destructive">{form.errors.code}</p>
                )}
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="branch-name">Nama Cabang</Label>
                <Input
                  id="branch-name"
                  required
                  value={form.data.name}
                  onChange={(e) => form.setData("name", e.target.value)}
                  placeholder="Artama - Surabaya"
                  aria-invalid={Boolean(form.errors.name)}
                />
                {form.errors.name && (
                  <p className="text-xs text-destructive">{form.errors.name}</p>
                )}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="branch-tax-mode">Mode Pajak</Label>
                <NativeSelect
                  id="branch-tax-mode"
                  value={form.data.tax_mode}
                  onChange={(e) => form.setData("tax_mode", e.target.value)}
                >
                  <option value="tax">Pajak (PKP)</option>
                  <option value="non_tax">Non-Pajak</option>
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="branch-phone">Telepon</Label>
                <Input
                  id="branch-phone"
                  value={form.data.phone}
                  onChange={(e) => form.setData("phone", e.target.value)}
                  placeholder="031-xxxxxxx"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="branch-email">Email</Label>
                <Input
                  id="branch-email"
                  type="email"
                  value={form.data.email}
                  onChange={(e) => form.setData("email", e.target.value)}
                  placeholder="cabang@triatama.id"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="branch-address">Alamat Cabang</Label>
              <Textarea
                id="branch-address"
                rows={2}
                value={form.data.address}
                onChange={(e) => form.setData("address", e.target.value)}
                placeholder="Alamat operasional cabang"
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border border-border/80 px-3 py-2.5">
              <div>
                <Label htmlFor="branch-active" className="text-sm font-medium">
                  Cabang Aktif
                </Label>
                <p className="text-xs text-muted-foreground">
                  Cabang aktif tersedia untuk transaksi dan lingkup akses user.
                </p>
              </div>
              <Switch
                id="branch-active"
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
                {form.processing ? "Menyimpan..." : "Simpan Cabang"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(deletingBranch)}
        onOpenChange={(open) => {
          if (!open) setDeletingBranch(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Cabang?</AlertDialogTitle>
            <AlertDialogDescription>
              Cabang{" "}
              <span className="font-semibold text-foreground">
                {deletingBranch?.name}
              </span>{" "}
              ({deletingBranch?.code}) akan dihapus permanen.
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
