import * as React from "react"
import { router, useForm, usePage } from "@inertiajs/react"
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
import { AppLayout } from "@/layouts/app-layout"
import type { SharedProps } from "@/types"

interface UserRow {
  id: number
  code: string | null
  name: string
  email: string
  phone: string | null
  division: string | null
  position: string | null
  default_company_id: number | null
  default_branch_id: number | null
  company_name: string | null
  branch_name: string | null
  is_active: boolean
  roles: string[]
  two_factor_enabled: boolean
  created_at: string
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

interface UsersIndexProps {
  users: UserRow[]
  roles: string[]
  companies: CompanyOption[]
  branches: BranchOption[]
  canManage: boolean
}

const columnHelper = createColumnHelper<DataTableFeatures, UserRow>()

export default function UsersIndexPage({
  users,
  roles,
  companies,
  branches,
  canManage,
}: UsersIndexProps) {
  const { auth } = usePage<SharedProps>().props
  const [statusFilter, setStatusFilter] = React.useState<string>("all")
  const [roleFilter, setRoleFilter] = React.useState<string>("all")
  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [editingUser, setEditingUser] = React.useState<UserRow | null>(null)
  const [deletingUser, setDeletingUser] = React.useState<UserRow | null>(null)
  const [isDeleting, setIsDeleting] = React.useState(false)

  const form = useForm({
    code: "",
    name: "",
    email: "",
    password: "",
    phone: "",
    division: "",
    position: "",
    default_company_id: "",
    default_branch_id: "",
    is_active: true,
    roles: [] as string[],
  })

  const filteredUsers = React.useMemo(() => {
    return users.filter((u) => {
      if (statusFilter === "active" && !u.is_active) return false
      if (statusFilter === "inactive" && u.is_active) return false
      if (roleFilter !== "all" && !u.roles.includes(roleFilter)) return false
      return true
    })
  }, [users, statusFilter, roleFilter])

  const filteredBranches = React.useMemo(() => {
    if (!form.data.default_company_id) return branches
    const companyId = Number(form.data.default_company_id)
    return branches.filter((b) => b.company_id === companyId)
  }, [branches, form.data.default_company_id])

  const openCreate = () => {
    setEditingUser(null)
    form.clearErrors()
    form.setData({
      code: "",
      name: "",
      email: "",
      password: "",
      phone: "",
      division: "",
      position: "",
      default_company_id: "",
      default_branch_id: "",
      is_active: true,
      roles: ["staff"],
    })
    setDialogOpen(true)
  }

  const openEdit = (user: UserRow) => {
    setEditingUser(user)
    form.clearErrors()
    form.setData({
      code: user.code ?? "",
      name: user.name,
      email: user.email,
      password: "",
      phone: user.phone ?? "",
      division: user.division ?? "",
      position: user.position ?? "",
      default_company_id: user.default_company_id
        ? String(user.default_company_id)
        : "",
      default_branch_id: user.default_branch_id
        ? String(user.default_branch_id)
        : "",
      is_active: user.is_active,
      roles: [...user.roles],
    })
    setDialogOpen(true)
  }

  const handleCompanyChange = (value: string) => {
    form.setData((prev) => {
      const stillValid =
        !value ||
        branches.some(
          (b) =>
            String(b.id) === prev.default_branch_id &&
            String(b.company_id) === value
        )
      return {
        ...prev,
        default_company_id: value,
        default_branch_id: stillValid ? prev.default_branch_id : "",
      }
    })
  }

  const toggleRole = (roleName: string, checked: boolean) => {
    form.setData((prev) => {
      const next = checked
        ? Array.from(new Set([...prev.roles, roleName]))
        : prev.roles.filter((r) => r !== roleName)
      return { ...prev, roles: next }
    })
  }

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()

    const payload = {
      ...form.data,
      default_company_id: form.data.default_company_id
        ? Number(form.data.default_company_id)
        : null,
      default_branch_id: form.data.default_branch_id
        ? Number(form.data.default_branch_id)
        : null,
    }

    form.transform(() => payload)

    if (editingUser) {
      form.put(`/core/users/${editingUser.id}`, {
        preserveScroll: true,
        onSuccess: () => {
          setDialogOpen(false)
          setEditingUser(null)
        },
      })
    } else {
      form.post("/core/users", {
        preserveScroll: true,
        onSuccess: () => {
          setDialogOpen(false)
        },
      })
    }
  }

  const confirmDelete = () => {
    if (!deletingUser) return
    setIsDeleting(true)
    router.delete(`/core/users/${deletingUser.id}`, {
      preserveScroll: true,
      onFinish: () => {
        setIsDeleting(false)
        setDeletingUser(null)
      },
    })
  }

  const columns = React.useMemo(
    () => [
      columnHelper.accessor("code", {
        header: "Kode",
        cell: ({ row }) => (
          <span className="font-mono text-xs font-medium text-[#092f60] dark:text-[#edf5ff]">
            {row.original.code || "-"}
          </span>
        ),
      }),
      columnHelper.accessor("name", {
        header: "Nama & Email",
        cell: ({ row }) => (
          <div className="min-w-[180px]">
            <div className="font-medium text-foreground">
              {row.original.name}
            </div>
            <div className="text-xs text-muted-foreground">
              {row.original.email}
            </div>
            {(row.original.division || row.original.position) && (
              <div className="text-[11px] text-muted-foreground">
                {[row.original.division, row.original.position]
                  .filter(Boolean)
                  .join(" / ")}
              </div>
            )}
          </div>
        ),
      }),
      columnHelper.accessor("company_name", {
        header: "Perusahaan / Cabang",
        cell: ({ row }) => (
          <div className="min-w-[150px] text-xs">
            <div className="font-medium text-foreground">
              {row.original.company_name || "Semua PT"}
            </div>
            <div className="text-muted-foreground">
              {row.original.branch_name || "-"}
            </div>
          </div>
        ),
      }),
      columnHelper.accessor("roles", {
        header: "Role",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex flex-wrap gap-1">
            {row.original.roles.length > 0 ? (
              row.original.roles.map((role) => (
                <Badge key={role} variant="secondary">
                  {role}
                </Badge>
              ))
            ) : (
              <span className="text-xs text-muted-foreground">Tanpa role</span>
            )}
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
      columnHelper.accessor("two_factor_enabled", {
        header: "2FA",
        cell: ({ row }) => (
          <Badge
            variant={row.original.two_factor_enabled ? "default" : "outline"}
          >
            {row.original.two_factor_enabled ? "Aktif" : "Nonaktif"}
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
          const isSelf = auth.user?.id === row.original.id
          return (
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                onClick={() => openEdit(row.original)}
                aria-label={`Ubah pengguna ${row.original.name}`}
              >
                <PencilIcon aria-hidden="true" className="size-3.5" />
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="icon-sm"
                disabled={isSelf}
                onClick={() => setDeletingUser(row.original)}
                aria-label={`Hapus pengguna ${row.original.name}`}
              >
                <Trash2Icon aria-hidden="true" className="size-3.5" />
              </Button>
            </div>
          )
        },
      }),
    ],
    [canManage, auth.user?.id]
  )

  return (
    <AppLayout title="Pengguna">
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-[#092f60] dark:text-[#edf5ff]">
              Master Pengguna
            </CardTitle>
            <CardDescription>
              Kelola akun pengguna, role akses RBAC, dan perusahaan/cabang
              default.
            </CardDescription>
          </div>
          {canManage && (
            <Button type="button" onClick={openCreate}>
              <PlusIcon aria-hidden="true" className="size-4" />
              <span>Tambah Pengguna</span>
            </Button>
          )}
        </CardHeader>
        <CardContent>
          <DataTable
            tableKey="core-users-table"
            columns={columns}
            data={filteredUsers}
            searchPlaceholder="Cari kode, nama, atau email..."
            emptyMessage="Belum ada pengguna yang cocok dengan filter. Ubah filter atau klik Tambah Pengguna."
            toolbarActions={
              <div className="flex flex-wrap items-center gap-2">
                <NativeSelect
                  aria-label="Filter status pengguna"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-8 w-36 text-xs"
                >
                  <option value="all">Semua Status</option>
                  <option value="active">Aktif</option>
                  <option value="inactive">Nonaktif</option>
                </NativeSelect>
                <NativeSelect
                  aria-label="Filter role pengguna"
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  className="h-8 w-40 text-xs"
                >
                  <option value="all">Semua Role</option>
                  {roles.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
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
              {editingUser ? "Edit Pengguna" : "Tambah Pengguna Baru"}
            </DialogTitle>
            <DialogDescription>
              Lengkapi identitas akun, lingkup PT/cabang default, dan role
              akses.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="user-code">Kode User</Label>
                <Input
                  id="user-code"
                  value={form.data.code}
                  onChange={(e) => form.setData("code", e.target.value)}
                  placeholder="Misal: ACC01"
                  aria-invalid={Boolean(form.errors.code)}
                />
                {form.errors.code && (
                  <p className="text-xs text-destructive">{form.errors.code}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="user-name">Nama Lengkap</Label>
                <Input
                  id="user-name"
                  required
                  value={form.data.name}
                  onChange={(e) => form.setData("name", e.target.value)}
                  placeholder="Nama lengkap pengguna"
                  aria-invalid={Boolean(form.errors.name)}
                />
                {form.errors.name && (
                  <p className="text-xs text-destructive">{form.errors.name}</p>
                )}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="user-email">Email</Label>
                <Input
                  id="user-email"
                  type="email"
                  required
                  value={form.data.email}
                  onChange={(e) => form.setData("email", e.target.value)}
                  placeholder="nama@triatama.id"
                  aria-invalid={Boolean(form.errors.email)}
                />
                {form.errors.email && (
                  <p className="text-xs text-destructive">
                    {form.errors.email}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="user-password">
                  {editingUser ? "Password Baru (opsional)" : "Password"}
                </Label>
                <Input
                  id="user-password"
                  type="password"
                  required={!editingUser}
                  value={form.data.password}
                  onChange={(e) => form.setData("password", e.target.value)}
                  placeholder={
                    editingUser ? "Kosongkan jika tetap" : "Minimal 8 karakter"
                  }
                  aria-invalid={Boolean(form.errors.password)}
                />
                {form.errors.password && (
                  <p className="text-xs text-destructive">
                    {form.errors.password}
                  </p>
                )}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="user-phone">Telepon</Label>
                <Input
                  id="user-phone"
                  value={form.data.phone}
                  onChange={(e) => form.setData("phone", e.target.value)}
                  placeholder="08xxxxxxxxxx"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="user-division">Divisi</Label>
                <Input
                  id="user-division"
                  value={form.data.division}
                  onChange={(e) => form.setData("division", e.target.value)}
                  placeholder="Accounting"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="user-position">Jabatan</Label>
                <Input
                  id="user-position"
                  value={form.data.position}
                  onChange={(e) => form.setData("position", e.target.value)}
                  placeholder="Staff / Manager"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="user-company">Perusahaan Default</Label>
                <NativeSelect
                  id="user-company"
                  value={form.data.default_company_id}
                  onChange={(e) => handleCompanyChange(e.target.value)}
                >
                  <option value="">Semua PT / Belum diatur</option>
                  {companies.map((company) => (
                    <option key={company.id} value={String(company.id)}>
                      {company.code} ({company.name})
                    </option>
                  ))}
                </NativeSelect>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="user-branch">Cabang Default</Label>
                <NativeSelect
                  id="user-branch"
                  value={form.data.default_branch_id}
                  onChange={(e) =>
                    form.setData("default_branch_id", e.target.value)
                  }
                >
                  <option value="">Semua Cabang / Belum diatur</option>
                  {filteredBranches.map((branch) => (
                    <option key={branch.id} value={String(branch.id)}>
                      {branch.code} ({branch.name})
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Role Akses</Label>
              <div className="grid grid-cols-2 gap-2 rounded-lg border border-border/80 bg-muted/20 p-3 sm:grid-cols-3">
                {roles.map((roleName) => {
                  const isChecked = form.data.roles.includes(roleName)
                  const id = `user-role-${roleName}`
                  return (
                    <label
                      key={roleName}
                      htmlFor={id}
                      className="flex items-center gap-2 text-xs font-medium"
                    >
                      <Checkbox
                        id={id}
                        checked={isChecked}
                        onCheckedChange={(checked) =>
                          toggleRole(roleName, Boolean(checked))
                        }
                      />
                      <span className="truncate">{roleName}</span>
                    </label>
                  )
                })}
              </div>
              {form.errors.roles && (
                <p className="text-xs text-destructive">{form.errors.roles}</p>
              )}
            </div>

            <div className="flex items-center justify-between rounded-lg border border-border/80 px-3 py-2.5">
              <div>
                <Label htmlFor="user-active" className="text-sm font-medium">
                  Status Akun Aktif
                </Label>
                <p className="text-xs text-muted-foreground">
                  Nonaktifkan jika pengguna tidak lagi menggunakan sistem.
                </p>
              </div>
              <Switch
                id="user-active"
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
                {form.processing
                  ? "Menyimpan..."
                  : editingUser
                    ? "Simpan Perubahan"
                    : "Simpan Pengguna"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(deletingUser)}
        onOpenChange={(open) => {
          if (!open) setDeletingUser(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Pengguna?</AlertDialogTitle>
            <AlertDialogDescription>
              Pengguna{" "}
              <span className="font-semibold text-foreground">
                {deletingUser?.name}
              </span>{" "}
              ({deletingUser?.email}) akan dihapus permanen dari sistem.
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
