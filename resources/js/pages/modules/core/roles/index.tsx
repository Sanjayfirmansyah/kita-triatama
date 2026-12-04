import * as React from "react"
import { router, useForm } from "@inertiajs/react"
import { createColumnHelper } from "@tanstack/react-table"
import { KeyRoundIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react"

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
import { AppLayout } from "@/layouts/app-layout"

interface RoleRow {
  id: number
  name: string
  users_count: number
  permissions: string[]
  is_system: boolean
}

interface RolesIndexProps {
  roles: RoleRow[]
  permissions: string[]
  canManage: boolean
}

const MODULE_LABELS: Record<string, string> = {
  core: "Core & Keamanan",
  master: "Master Data",
  accounting: "Accounting",
  finance: "Finance",
  hrga: "HRGA & KPI",
  hse: "HSE",
  transport: "Transport",
  warehouse: "Warehouse",
  marketing: "Marketing",
  production: "Production",
  it: "IT & Integrasi",
}

const columnHelper = createColumnHelper<DataTableFeatures, RoleRow>()

export default function RolesIndexPage({
  roles,
  permissions,
  canManage,
}: RolesIndexProps) {
  const [roleDialogOpen, setRoleDialogOpen] = React.useState(false)
  const [permDialogOpen, setPermDialogOpen] = React.useState(false)
  const [editingRole, setEditingRole] = React.useState<RoleRow | null>(null)
  const [deletingRole, setDeletingRole] = React.useState<RoleRow | null>(null)
  const [isDeleting, setIsDeleting] = React.useState(false)

  const roleForm = useForm({
    name: "",
    permissions: [] as string[],
  })

  const permForm = useForm({
    name: "",
  })

  const groupedPermissions = React.useMemo(() => {
    const groups = new Map<string, string[]>()
    for (const perm of permissions) {
      const prefix = perm.includes(".") ? perm.split(".")[0] : "lainnya"
      const current = groups.get(prefix) ?? []
      current.push(perm)
      groups.set(prefix, current)
    }
    return Array.from(groups.entries()).map(([key, items]) => ({
      key,
      label: MODULE_LABELS[key] ?? key.toUpperCase(),
      items,
    }))
  }, [permissions])

  const openCreateRole = () => {
    setEditingRole(null)
    roleForm.clearErrors()
    roleForm.setData({ name: "", permissions: [] })
    setRoleDialogOpen(true)
  }

  const openEditRole = (role: RoleRow) => {
    setEditingRole(role)
    roleForm.clearErrors()
    roleForm.setData({
      name: role.name,
      permissions: [...role.permissions],
    })
    setRoleDialogOpen(true)
  }

  const togglePermission = (perm: string, checked: boolean) => {
    roleForm.setData((prev) => ({
      ...prev,
      permissions: checked
        ? Array.from(new Set([...prev.permissions, perm]))
        : prev.permissions.filter((p) => p !== perm),
    }))
  }

  const toggleGroupPermissions = (groupItems: string[], checked: boolean) => {
    roleForm.setData((prev) => {
      if (checked) {
        return {
          ...prev,
          permissions: Array.from(new Set([...prev.permissions, ...groupItems])),
        }
      }
      const removeSet = new Set(groupItems)
      return {
        ...prev,
        permissions: prev.permissions.filter((p) => !removeSet.has(p)),
      }
    })
  }

  const handleRoleSubmit = (event: React.FormEvent) => {
    event.preventDefault()

    if (editingRole) {
      roleForm.put(`/core/roles/${editingRole.id}`, {
        preserveScroll: true,
        onSuccess: () => {
          setRoleDialogOpen(false)
          setEditingRole(null)
        },
      })
    } else {
      roleForm.post("/core/roles", {
        preserveScroll: true,
        onSuccess: () => {
          setRoleDialogOpen(false)
        },
      })
    }
  }

  const handlePermissionSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    permForm.post("/core/permissions", {
      preserveScroll: true,
      onSuccess: () => {
        permForm.reset()
        setPermDialogOpen(false)
      },
    })
  }

  const confirmDeleteRole = () => {
    if (!deletingRole) return
    setIsDeleting(true)
    router.delete(`/core/roles/${deletingRole.id}`, {
      preserveScroll: true,
      onFinish: () => {
        setIsDeleting(false)
        setDeletingRole(null)
      },
    })
  }

  const columns = React.useMemo(
    () => [
      columnHelper.accessor("name", {
        header: "Nama Role",
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <span className="font-semibold text-[#092f60] dark:text-[#edf5ff]">
              {row.original.name}
            </span>
            {row.original.is_system && (
              <Badge
                variant="secondary"
                className="bg-[#092f60]/10 text-[#092f60] dark:bg-[#3894e0]/20 dark:text-[#6db8f7]"
              >
                Sistem
              </Badge>
            )}
          </div>
        ),
      }),
      columnHelper.accessor("users_count", {
        header: "Pengguna",
        cell: ({ row }) => (
          <span className="text-sm font-medium">
            {row.original.users_count} akun
          </span>
        ),
      }),
      columnHelper.accessor("permissions", {
        header: "Hak Akses (Permission)",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex max-w-md flex-wrap items-center gap-1">
            <Badge variant="outline">
              {row.original.permissions.length} permission
            </Badge>
            {row.original.permissions.slice(0, 4).map((perm) => (
              <Badge key={perm} variant="secondary" className="font-mono text-[11px]">
                {perm}
              </Badge>
            ))}
            {row.original.permissions.length > 4 && (
              <span className="text-xs text-muted-foreground">
                +{row.original.permissions.length - 4} lainnya
              </span>
            )}
          </div>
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
                size="sm"
                onClick={() => openEditRole(row.original)}
              >
                <PencilIcon aria-hidden="true" className="size-3.5" />
                <span>Matrix</span>
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="icon-sm"
                disabled={row.original.is_system}
                onClick={() => setDeletingRole(row.original)}
                aria-label={`Hapus role ${row.original.name}`}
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
    <AppLayout title="Role & Permission">
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-[#092f60] dark:text-[#edf5ff]">
              Master Role & Permission
            </CardTitle>
            <CardDescription>
              Atur role RBAC dan matriks hak akses per modul yang mengontrol
              halaman serta visibilitas menu sidebar.
            </CardDescription>
          </div>
          {canManage && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  permForm.clearErrors()
                  permForm.reset()
                  setPermDialogOpen(true)
                }}
              >
                <KeyRoundIcon aria-hidden="true" className="size-4" />
                <span>Tambah Permission</span>
              </Button>
              <Button type="button" onClick={openCreateRole}>
                <PlusIcon aria-hidden="true" className="size-4" />
                <span>Tambah Role</span>
              </Button>
            </div>
          )}
        </CardHeader>
        <CardContent>
          <DataTable
            tableKey="core-roles-table"
            columns={columns}
            data={roles}
            searchPlaceholder="Cari nama role..."
            emptyMessage="Belum ada role terdaftar. Klik Tambah Role untuk membuat role baru."
          />
        </CardContent>
      </Card>

      <Dialog open={roleDialogOpen} onOpenChange={setRoleDialogOpen}>
        <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editingRole
                ? `Edit Role: ${editingRole.name}`
                : "Tambah Role Baru"}
            </DialogTitle>
            <DialogDescription>
              Tentukan nama role (huruf kecil, angka, tanda hubung) lalu pilih
              permission yang diizinkan.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleRoleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="role-name">Nama Role</Label>
              <Input
                id="role-name"
                required
                readOnly={Boolean(editingRole?.is_system)}
                value={roleForm.data.name}
                onChange={(e) => roleForm.setData("name", e.target.value)}
                placeholder="Misal: branch-admin"
                aria-invalid={Boolean(roleForm.errors.name)}
              />
              {editingRole?.is_system && (
                <p className="text-xs text-muted-foreground">
                  Role sistem super-admin otomatis memiliki seluruh permission.
                </p>
              )}
              {roleForm.errors.name && (
                <p className="text-xs text-destructive">
                  {roleForm.errors.name}
                </p>
              )}
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>Matriks Permission per Modul</Label>
                <span className="text-xs text-muted-foreground">
                  {roleForm.data.permissions.length} dari {permissions.length}{" "}
                  dipilih
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {groupedPermissions.map((group) => {
                  const selectedCount = group.items.filter((p) =>
                    roleForm.data.permissions.includes(p)
                  ).length
                  const allSelected =
                    group.items.length > 0 &&
                    selectedCount === group.items.length
                  const someSelected =
                    selectedCount > 0 && selectedCount < group.items.length
                  const groupId = `perm-group-${group.key}`

                  return (
                    <div
                      key={group.key}
                      className="rounded-lg border border-border/80 bg-muted/20 p-3"
                    >
                      <div className="mb-2 flex items-center justify-between border-b border-border/60 pb-2">
                        <label
                          htmlFor={groupId}
                          className="flex items-center gap-2 text-xs font-semibold text-[#092f60] dark:text-[#edf5ff]"
                        >
                          <Checkbox
                            id={groupId}
                            checked={allSelected}
                            indeterminate={someSelected}
                            disabled={Boolean(editingRole?.is_system)}
                            onCheckedChange={(checked) =>
                              toggleGroupPermissions(
                                group.items,
                                Boolean(checked)
                              )
                            }
                          />
                          <span>{group.label}</span>
                        </label>
                        <span className="text-[11px] text-muted-foreground">
                          {selectedCount}/{group.items.length}
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        {group.items.map((perm) => {
                          const permId = `perm-${perm}`
                          const checked =
                            Boolean(editingRole?.is_system) ||
                            roleForm.data.permissions.includes(perm)

                          return (
                            <label
                              key={perm}
                              htmlFor={permId}
                              className="flex items-center gap-2 text-xs"
                            >
                              <Checkbox
                                id={permId}
                                checked={checked}
                                disabled={Boolean(editingRole?.is_system)}
                                onCheckedChange={(value) =>
                                  togglePermission(perm, Boolean(value))
                                }
                              />
                              <span className="font-mono text-[11px] text-foreground">
                                {perm}
                              </span>
                            </label>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setRoleDialogOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={roleForm.processing}>
                {roleForm.processing ? "Menyimpan..." : "Simpan Role"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={permDialogOpen} onOpenChange={setPermDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Tambah Permission Baru</DialogTitle>
            <DialogDescription>
              Gunakan format standar modul.resource.aksi (contoh:
              accounting.journals.post).
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handlePermissionSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="permission-name">Kode Permission</Label>
              <Input
                id="permission-name"
                required
                value={permForm.data.name}
                onChange={(e) => permForm.setData("name", e.target.value)}
                placeholder="accounting.journals.view"
                aria-invalid={Boolean(permForm.errors.name)}
              />
              {permForm.errors.name && (
                <p className="text-xs text-destructive">
                  {permForm.errors.name}
                </p>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setPermDialogOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={permForm.processing}>
                {permForm.processing ? "Menyimpan..." : "Simpan Permission"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(deletingRole)}
        onOpenChange={(open) => {
          if (!open) setDeletingRole(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Role?</AlertDialogTitle>
            <AlertDialogDescription>
              Role{" "}
              <span className="font-semibold text-foreground">
                {deletingRole?.name}
              </span>{" "}
              akan dihapus permanen. Pastikan tidak ada pengguna yang masih
              memakai role ini.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              type="button"
              variant="destructive"
              disabled={isDeleting}
              onClick={confirmDeleteRole}
            >
              {isDeleting ? "Menghapus..." : "Ya, Hapus"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppLayout>
  )
}
