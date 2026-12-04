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
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { AppLayout } from "@/layouts/app-layout"

interface CompanyRow {
  id: number
  code: string
  name: string
  legal_name: string
  npwp: string | null
  legacy_prefix: string | null
  phone: string | null
  email: string | null
  address: string | null
  director_name: string | null
  is_active: boolean
  branches_count: number
  departments_count: number
  bank_accounts_count: number
}

interface CompaniesIndexProps {
  companies: CompanyRow[]
  canManage: boolean
}

const columnHelper = createColumnHelper<DataTableFeatures, CompanyRow>()

export default function CompaniesIndexPage({
  companies,
  canManage,
}: CompaniesIndexProps) {
  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [editingCompany, setEditingCompany] = React.useState<CompanyRow | null>(
    null
  )
  const [deletingCompany, setDeletingCompany] =
    React.useState<CompanyRow | null>(null)
  const [isDeleting, setIsDeleting] = React.useState(false)

  const form = useForm({
    code: "",
    name: "",
    legal_name: "",
    npwp: "",
    legacy_prefix: "",
    director_name: "",
    phone: "",
    email: "",
    address: "",
    is_active: true,
  })

  const openCreate = () => {
    setEditingCompany(null)
    form.clearErrors()
    form.setData({
      code: "",
      name: "",
      legal_name: "",
      npwp: "",
      legacy_prefix: "",
      director_name: "",
      phone: "",
      email: "",
      address: "",
      is_active: true,
    })
    setDialogOpen(true)
  }

  const openEdit = (company: CompanyRow) => {
    setEditingCompany(company)
    form.clearErrors()
    form.setData({
      code: company.code,
      name: company.name,
      legal_name: company.legal_name,
      npwp: company.npwp ?? "",
      legacy_prefix: company.legacy_prefix ?? "",
      director_name: company.director_name ?? "",
      phone: company.phone ?? "",
      email: company.email ?? "",
      address: company.address ?? "",
      is_active: company.is_active,
    })
    setDialogOpen(true)
  }

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()

    if (editingCompany) {
      form.put(`/master/companies/${editingCompany.id}`, {
        preserveScroll: true,
        onSuccess: () => {
          setDialogOpen(false)
          setEditingCompany(null)
        },
      })
    } else {
      form.post("/master/companies", {
        preserveScroll: true,
        onSuccess: () => {
          setDialogOpen(false)
        },
      })
    }
  }

  const confirmDelete = () => {
    if (!deletingCompany) return
    setIsDeleting(true)
    router.delete(`/master/companies/${deletingCompany.id}`, {
      preserveScroll: true,
      onFinish: () => {
        setIsDeleting(false)
        setDeletingCompany(null)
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
        header: "Nama Perusahaan & Legal",
        cell: ({ row }) => (
          <div className="min-w-[200px]">
            <div className="font-medium text-foreground">
              {row.original.name}
            </div>
            <div className="text-xs text-muted-foreground">
              {row.original.legal_name}
            </div>
          </div>
        ),
      }),
      columnHelper.accessor("npwp", {
        header: "NPWP",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground">
            {row.original.npwp || "-"}
          </span>
        ),
      }),
      columnHelper.accessor("legacy_prefix", {
        header: "Prefix Legacy",
        cell: ({ row }) =>
          row.original.legacy_prefix ? (
            <Badge variant="secondary" className="font-mono text-[11px]">
              {row.original.legacy_prefix}
            </Badge>
          ) : (
            <span className="text-xs text-muted-foreground">-</span>
          ),
      }),
      columnHelper.accessor("branches_count", {
        header: "Cabang",
        cell: ({ row }) => (
          <Badge variant="outline">{row.original.branches_count} cabang</Badge>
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
                aria-label={`Edit perusahaan ${row.original.name}`}
              >
                <PencilIcon aria-hidden="true" className="size-3.5" />
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="icon-sm"
                onClick={() => setDeletingCompany(row.original)}
                aria-label={`Hapus perusahaan ${row.original.name}`}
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
    <AppLayout title="Perusahaan (PT)">
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-[#092f60] dark:text-[#edf5ff]">
              Master Perusahaan (PT)
            </CardTitle>
            <CardDescription>
              Daftar entitas badan hukum untuk sistem Multi-PT satu pintu
              Triatama Group.
            </CardDescription>
          </div>
          {canManage && (
            <Button type="button" onClick={openCreate}>
              <PlusIcon aria-hidden="true" className="size-4" />
              <span>Tambah Perusahaan</span>
            </Button>
          )}
        </CardHeader>
        <CardContent>
          <DataTable
            tableKey="master-companies-table"
            columns={columns}
            data={companies}
            searchPlaceholder="Cari kode, nama PT, atau NPWP..."
            emptyMessage="Belum ada perusahaan terdaftar. Klik Tambah Perusahaan untuk menambahkan entitas PT."
          />
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingCompany ? "Edit Perusahaan" : "Tambah Perusahaan Baru"}
            </DialogTitle>
            <DialogDescription>
              Masukkan identitas perusahaan, NPWP, dan prefix tabel legacy jika
              terhubung dengan migrasi w131.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="company-code">Kode PT</Label>
                <Input
                  id="company-code"
                  required
                  value={form.data.code}
                  onChange={(e) =>
                    form.setData("code", e.target.value.toUpperCase())
                  }
                  placeholder="ARTAMA"
                  aria-invalid={Boolean(form.errors.code)}
                />
                {form.errors.code && (
                  <p className="text-xs text-destructive">{form.errors.code}</p>
                )}
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="company-name">Nama Singkat</Label>
                <Input
                  id="company-name"
                  required
                  value={form.data.name}
                  onChange={(e) => form.setData("name", e.target.value)}
                  placeholder="Artama Sentosa"
                  aria-invalid={Boolean(form.errors.name)}
                />
                {form.errors.name && (
                  <p className="text-xs text-destructive">{form.errors.name}</p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="company-legal-name">Nama Legal (Resmi)</Label>
              <Input
                id="company-legal-name"
                required
                value={form.data.legal_name}
                onChange={(e) => form.setData("legal_name", e.target.value)}
                placeholder="PT. Artama Sentosa Indonesia"
                aria-invalid={Boolean(form.errors.legal_name)}
              />
              {form.errors.legal_name && (
                <p className="text-xs text-destructive">
                  {form.errors.legal_name}
                </p>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="company-npwp">NPWP</Label>
                <Input
                  id="company-npwp"
                  value={form.data.npwp}
                  onChange={(e) => form.setData("npwp", e.target.value)}
                  placeholder="00.000.000.0-000.000"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="company-prefix">Prefix Legacy w131</Label>
                <Input
                  id="company-prefix"
                  value={form.data.legacy_prefix}
                  onChange={(e) =>
                    form.setData("legacy_prefix", e.target.value)
                  }
                  placeholder="artama / triata"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="company-director">Direktur</Label>
                <Input
                  id="company-director"
                  value={form.data.director_name}
                  onChange={(e) =>
                    form.setData("director_name", e.target.value)
                  }
                  placeholder="Nama direktur"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="company-phone">Telepon</Label>
                <Input
                  id="company-phone"
                  value={form.data.phone}
                  onChange={(e) => form.setData("phone", e.target.value)}
                  placeholder="031-xxxxxxx"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="company-email">Email</Label>
                <Input
                  id="company-email"
                  type="email"
                  value={form.data.email}
                  onChange={(e) => form.setData("email", e.target.value)}
                  placeholder="info@perusahaan.id"
                  aria-invalid={Boolean(form.errors.email)}
                />
                {form.errors.email && (
                  <p className="text-xs text-destructive">
                    {form.errors.email}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="company-address">Alamat Kantor Pusat</Label>
              <Textarea
                id="company-address"
                rows={2}
                value={form.data.address}
                onChange={(e) => form.setData("address", e.target.value)}
                placeholder="Alamat lengkap perusahaan"
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border border-border/80 px-3 py-2.5">
              <div>
                <Label htmlFor="company-active" className="text-sm font-medium">
                  Perusahaan Aktif
                </Label>
                <p className="text-xs text-muted-foreground">
                  Entitas aktif dapat dipilih pada cabang, user, dan jurnal.
                </p>
              </div>
              <Switch
                id="company-active"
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
                {form.processing ? "Menyimpan..." : "Simpan Perusahaan"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(deletingCompany)}
        onOpenChange={(open) => {
          if (!open) setDeletingCompany(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Perusahaan?</AlertDialogTitle>
            <AlertDialogDescription>
              Perusahaan{" "}
              <span className="font-semibold text-foreground">
                {deletingCompany?.name}
              </span>{" "}
              ({deletingCompany?.code}) akan dihapus jika tidak memiliki cabang
              atau rekening aktif.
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
