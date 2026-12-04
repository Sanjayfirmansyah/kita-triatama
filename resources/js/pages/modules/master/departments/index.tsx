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

interface DepartmentRow {
  id: number
  company_id: number | null
  company_name: string | null
  code: string
  name: string
  description: string | null
  is_active: boolean
}

interface CompanyOption {
  id: number
  code: string
  name: string
  legal_name: string
}

interface DepartmentsIndexProps {
  departments: DepartmentRow[]
  companies: CompanyOption[]
  canManage: boolean
}

const columnHelper = createColumnHelper<DataTableFeatures, DepartmentRow>()

export default function DepartmentsIndexPage({
  departments,
  companies,
  canManage,
}: DepartmentsIndexProps) {
  const [companyFilter, setCompanyFilter] = React.useState<string>("all")
  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [editingDepartment, setEditingDepartment] =
    React.useState<DepartmentRow | null>(null)
  const [deletingDepartment, setDeletingDepartment] =
    React.useState<DepartmentRow | null>(null)
  const [isDeleting, setIsDeleting] = React.useState(false)

  const form = useForm({
    company_id: "",
    code: "",
    name: "",
    description: "",
    is_active: true,
  })

  const filteredDepartments = React.useMemo(() => {
    if (companyFilter === "all") return departments
    if (companyFilter === "group") {
      return departments.filter((d) => d.company_id === null)
    }
    return departments.filter((d) => String(d.company_id) === companyFilter)
  }, [departments, companyFilter])

  const openCreate = () => {
    setEditingDepartment(null)
    form.clearErrors()
    form.setData({
      company_id: "",
      code: "",
      name: "",
      description: "",
      is_active: true,
    })
    setDialogOpen(true)
  }

  const openEdit = (dept: DepartmentRow) => {
    setEditingDepartment(dept)
    form.clearErrors()
    form.setData({
      company_id: dept.company_id ? String(dept.company_id) : "",
      code: dept.code,
      name: dept.name,
      description: dept.description ?? "",
      is_active: dept.is_active,
    })
    setDialogOpen(true)
  }

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()

    form.transform((data) => ({
      ...data,
      company_id: data.company_id ? Number(data.company_id) : null,
    }))

    if (editingDepartment) {
      form.put(`/master/departments/${editingDepartment.id}`, {
        preserveScroll: true,
        onSuccess: () => {
          setDialogOpen(false)
          setEditingDepartment(null)
        },
      })
    } else {
      form.post("/master/departments", {
        preserveScroll: true,
        onSuccess: () => {
          setDialogOpen(false)
        },
      })
    }
  }

  const confirmDelete = () => {
    if (!deletingDepartment) return
    setIsDeleting(true)
    router.delete(`/master/departments/${deletingDepartment.id}`, {
      preserveScroll: true,
      onFinish: () => {
        setIsDeleting(false)
        setDeletingDepartment(null)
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
        header: "Nama Divisi / Departemen",
        cell: ({ row }) => (
          <span className="font-medium text-foreground">
            {row.original.name}
          </span>
        ),
      }),
      columnHelper.accessor("company_name", {
        header: "Lingkup PT",
        cell: ({ row }) =>
          row.original.company_name ? (
            <Badge variant="secondary">{row.original.company_name}</Badge>
          ) : (
            <Badge variant="outline">Lintas PT (Grup)</Badge>
          ),
      }),
      columnHelper.accessor("description", {
        header: "Keterangan",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {row.original.description || "-"}
          </span>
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
                aria-label={`Edit divisi ${row.original.name}`}
              >
                <PencilIcon aria-hidden="true" className="size-3.5" />
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="icon-sm"
                onClick={() => setDeletingDepartment(row.original)}
                aria-label={`Hapus divisi ${row.original.name}`}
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
    <AppLayout title="Divisi & Departemen">
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-[#092f60] dark:text-[#edf5ff]">
              Master Divisi & Departemen
            </CardTitle>
            <CardDescription>
              Kelola unit kerja standar lintas PT atau khusus entitas perusahaan
              tertentu.
            </CardDescription>
          </div>
          {canManage && (
            <Button type="button" onClick={openCreate}>
              <PlusIcon aria-hidden="true" className="size-4" />
              <span>Tambah Divisi</span>
            </Button>
          )}
        </CardHeader>
        <CardContent>
          <DataTable
            tableKey="master-departments-table"
            columns={columns}
            data={filteredDepartments}
            searchPlaceholder="Cari kode atau nama divisi..."
            emptyMessage="Belum ada divisi pada filter ini. Ubah filter atau klik Tambah Divisi."
            toolbarActions={
              <NativeSelect
                aria-label="Filter divisi berdasarkan lingkup PT"
                value={companyFilter}
                onChange={(e) => setCompanyFilter(e.target.value)}
                className="h-8 w-52 text-xs"
              >
                <option value="all">Semua Lingkup</option>
                <option value="group">Lintas PT (Grup)</option>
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
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingDepartment ? "Edit Divisi" : "Tambah Divisi Baru"}
            </DialogTitle>
            <DialogDescription>
              Kosongkan pilihan perusahaan jika divisi berlaku lintas seluruh PT
              di Triatama Group.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="dept-code">Kode</Label>
                <Input
                  id="dept-code"
                  required
                  value={form.data.code}
                  onChange={(e) =>
                    form.setData("code", e.target.value.toUpperCase())
                  }
                  placeholder="ACC"
                  aria-invalid={Boolean(form.errors.code)}
                />
                {form.errors.code && (
                  <p className="text-xs text-destructive">{form.errors.code}</p>
                )}
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="dept-name">Nama Divisi</Label>
                <Input
                  id="dept-name"
                  required
                  value={form.data.name}
                  onChange={(e) => form.setData("name", e.target.value)}
                  placeholder="Accounting & Tax"
                  aria-invalid={Boolean(form.errors.name)}
                />
                {form.errors.name && (
                  <p className="text-xs text-destructive">{form.errors.name}</p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="dept-company">Lingkup Perusahaan</Label>
              <NativeSelect
                id="dept-company"
                value={form.data.company_id}
                onChange={(e) => form.setData("company_id", e.target.value)}
              >
                <option value="">Lintas PT (Berlaku untuk Grup)</option>
                {companies.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.code} ({c.legal_name})
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="dept-desc">Keterangan</Label>
              <Textarea
                id="dept-desc"
                rows={2}
                value={form.data.description}
                onChange={(e) => form.setData("description", e.target.value)}
                placeholder="Ringkasan tanggung jawab divisi"
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border border-border/80 px-3 py-2.5">
              <div>
                <Label htmlFor="dept-active" className="text-sm font-medium">
                  Divisi Aktif
                </Label>
                <p className="text-xs text-muted-foreground">
                  Tampilkan divisi pada pilihan referensi modul ERP.
                </p>
              </div>
              <Switch
                id="dept-active"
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
                {form.processing ? "Menyimpan..." : "Simpan Divisi"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(deletingDepartment)}
        onOpenChange={(open) => {
          if (!open) setDeletingDepartment(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Divisi?</AlertDialogTitle>
            <AlertDialogDescription>
              Divisi{" "}
              <span className="font-semibold text-foreground">
                {deletingDepartment?.name}
              </span>{" "}
              ({deletingDepartment?.code}) akan dihapus permanen.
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
