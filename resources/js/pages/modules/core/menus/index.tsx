import * as React from "react"
import { router, useForm } from "@inertiajs/react"
import { createColumnHelper } from "@tanstack/react-table"
import {
  CornerDownRightIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react"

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
import { getMenuIcon, MENU_ICON_OPTIONS } from "@/lib/menu-icons"

interface MenuRow {
  id: number
  parent_id: number | null
  parent_title: string | null
  group_label: string
  group_order: number
  title: string
  url: string
  icon: string | null
  permission_name: string | null
  badge: string | null
  sort_order: number
  is_active: boolean
  children_count: number
}

interface ParentMenuOption {
  id: number
  title: string
  group_label: string
  group_order: number
}

interface MenusIndexProps {
  menus: MenuRow[]
  parentOptions: ParentMenuOption[]
  groupLabels: string[]
  permissions: string[]
  canManage: boolean
}

const columnHelper = createColumnHelper<DataTableFeatures, MenuRow>()

export default function MenusIndexPage({
  menus,
  parentOptions,
  groupLabels,
  permissions,
  canManage,
}: MenusIndexProps) {
  const [groupFilter, setGroupFilter] = React.useState<string>("all")
  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [editingMenu, setEditingMenu] = React.useState<MenuRow | null>(null)
  const [deletingMenu, setDeletingMenu] = React.useState<MenuRow | null>(null)
  const [isDeleting, setIsDeleting] = React.useState(false)
  const [togglingId, setTogglingId] = React.useState<number | null>(null)

  const form = useForm({
    parent_id: "",
    group_label: "Modul ERP",
    group_order: 40,
    title: "",
    url: "/",
    icon: "folder",
    permission_name: "",
    badge: "",
    sort_order: 10,
    is_active: true,
  })

  const filteredMenus = React.useMemo(() => {
    if (groupFilter === "all") return menus
    return menus.filter((m) => m.group_label === groupFilter)
  }, [menus, groupFilter])

  const selectedParent = React.useMemo(() => {
    if (!form.data.parent_id) return null
    return (
      parentOptions.find((p) => String(p.id) === form.data.parent_id) ?? null
    )
  }, [parentOptions, form.data.parent_id])

  const availableParents = React.useMemo(() => {
    if (!editingMenu) return parentOptions
    if (editingMenu.children_count > 0) return []
    return parentOptions.filter((p) => p.id !== editingMenu.id)
  }, [parentOptions, editingMenu])

  const openCreate = () => {
    setEditingMenu(null)
    form.clearErrors()
    form.setData({
      parent_id: "",
      group_label: groupLabels[0] ?? "Modul ERP",
      group_order: 40,
      title: "",
      url: "/",
      icon: "folder",
      permission_name: "",
      badge: "",
      sort_order: 10,
      is_active: true,
    })
    setDialogOpen(true)
  }

  const openEdit = (menu: MenuRow) => {
    setEditingMenu(menu)
    form.clearErrors()
    form.setData({
      parent_id: menu.parent_id ? String(menu.parent_id) : "",
      group_label: menu.group_label,
      group_order: menu.group_order,
      title: menu.title,
      url: menu.url,
      icon: menu.icon ?? "",
      permission_name: menu.permission_name ?? "",
      badge: menu.badge ?? "",
      sort_order: menu.sort_order,
      is_active: menu.is_active,
    })
    setDialogOpen(true)
  }

  const handleParentChange = (parentId: string) => {
    const parent = parentOptions.find((p) => String(p.id) === parentId)
    form.setData((prev) => ({
      ...prev,
      parent_id: parentId,
      group_label: parent ? parent.group_label : prev.group_label,
      group_order: parent ? parent.group_order : prev.group_order,
    }))
  }

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()

    form.transform((data) => ({
      ...data,
      parent_id: data.parent_id ? Number(data.parent_id) : null,
      group_order: Number(data.group_order),
      sort_order: Number(data.sort_order),
      icon: data.parent_id ? null : data.icon || null,
      permission_name: data.permission_name || null,
      badge: data.badge || null,
    }))

    if (editingMenu) {
      form.put(`/core/menus/${editingMenu.id}`, {
        preserveScroll: true,
        onSuccess: () => {
          setDialogOpen(false)
          setEditingMenu(null)
        },
      })
    } else {
      form.post("/core/menus", {
        preserveScroll: true,
        onSuccess: () => {
          setDialogOpen(false)
        },
      })
    }
  }

  const handleToggleActive = (menu: MenuRow) => {
    if (!canManage) return
    setTogglingId(menu.id)
    router.patch(
      `/core/menus/${menu.id}/toggle`,
      {},
      {
        preserveScroll: true,
        onFinish: () => setTogglingId(null),
      }
    )
  }

  const confirmDelete = () => {
    if (!deletingMenu) return
    setIsDeleting(true)
    router.delete(`/core/menus/${deletingMenu.id}`, {
      preserveScroll: true,
      onFinish: () => {
        setIsDeleting(false)
        setDeletingMenu(null)
      },
    })
  }

  const columns = React.useMemo(
    () => [
      columnHelper.accessor("group_label", {
        header: "Grup",
        cell: ({ row }) => (
          <div className="text-xs">
            <div className="font-medium text-foreground">
              {row.original.group_label}
            </div>
            <div className="text-[11px] text-muted-foreground">
              Urutan grup: {row.original.group_order}
            </div>
          </div>
        ),
      }),
      columnHelper.accessor("sort_order", {
        header: "Urutan",
        cell: ({ row }) => (
          <span className="font-mono text-xs">{row.original.sort_order}</span>
        ),
      }),
      columnHelper.accessor("title", {
        header: "Judul Menu",
        cell: ({ row }) => (
          <div className="flex items-center gap-1.5">
            {row.original.parent_id !== null && (
              <CornerDownRightIcon
                aria-hidden="true"
                className="size-3.5 shrink-0 text-muted-foreground"
              />
            )}
            <div>
              <div className="font-medium text-[#092f60] dark:text-[#edf5ff]">
                {row.original.title}
              </div>
              {row.original.parent_title && (
                <div className="text-[11px] text-muted-foreground">
                  Submenu dari {row.original.parent_title}
                </div>
              )}
            </div>
          </div>
        ),
      }),
      columnHelper.accessor("url", {
        header: "URL",
        cell: ({ row }) => (
          <code className="rounded bg-muted px-1.5 py-0.5 text-xs text-foreground">
            {row.original.url}
          </code>
        ),
      }),
      columnHelper.accessor("icon", {
        header: "Icon",
        enableSorting: false,
        cell: ({ row }) => {
          const Icon = getMenuIcon(row.original.icon)
          if (!Icon) {
            return <span className="text-xs text-muted-foreground">-</span>
          }
          return (
            <div className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <Icon
                aria-hidden="true"
                className="size-4 text-[#07539a] dark:text-[#4dd0cf]"
              />
              <span className="font-mono text-[11px]">{row.original.icon}</span>
            </div>
          )
        },
      }),
      columnHelper.accessor("permission_name", {
        header: "Permission",
        cell: ({ row }) =>
          row.original.permission_name ? (
            <Badge variant="secondary" className="font-mono text-[11px]">
              {row.original.permission_name}
            </Badge>
          ) : (
            <Badge variant="outline">Semua User</Badge>
          ),
      }),
      columnHelper.accessor("is_active", {
        header: "Aktif",
        cell: ({ row }) => (
          <Switch
            checked={row.original.is_active}
            disabled={!canManage || togglingId === row.original.id}
            onCheckedChange={() => handleToggleActive(row.original)}
            aria-label={`Ubah status aktif menu ${row.original.title}`}
          />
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
                aria-label={`Edit menu ${row.original.title}`}
              >
                <PencilIcon aria-hidden="true" className="size-3.5" />
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="icon-sm"
                onClick={() => setDeletingMenu(row.original)}
                aria-label={`Hapus menu ${row.original.title}`}
              >
                <Trash2Icon aria-hidden="true" className="size-3.5" />
              </Button>
            </div>
          )
        },
      }),
    ],
    [canManage, togglingId]
  )

  return (
    <AppLayout title="Menu Sidebar">
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-[#092f60] dark:text-[#edf5ff]">
              Master Menu Sidebar Dinamis
            </CardTitle>
            <CardDescription>
              Susun grup, hierarki submenu, icon, urutan, dan permission. Setiap
              perubahan langsung diperbarui di sidebar.
            </CardDescription>
          </div>
          {canManage && (
            <Button type="button" onClick={openCreate}>
              <PlusIcon aria-hidden="true" className="size-4" />
              <span>Tambah Menu</span>
            </Button>
          )}
        </CardHeader>
        <CardContent>
          <DataTable
            tableKey="core-menus-table"
            columns={columns}
            data={filteredMenus}
            searchPlaceholder="Cari judul menu, URL, atau permission..."
            emptyMessage="Belum ada menu pada grup ini. Pilih grup lain atau klik Tambah Menu."
            toolbarActions={
              <NativeSelect
                aria-label="Filter grup menu"
                value={groupFilter}
                onChange={(e) => setGroupFilter(e.target.value)}
                className="h-8 w-44 text-xs"
              >
                <option value="all">Semua Grup</option>
                {groupLabels.map((label) => (
                  <option key={label} value={label}>
                    {label}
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
              {editingMenu ? "Edit Menu Sidebar" : "Tambah Menu Sidebar"}
            </DialogTitle>
            <DialogDescription>
              Atur posisi menu sebagai menu utama atau submenu (maksimal 2
              level) beserta permission aksesnya.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="menu-parent">Induk Menu</Label>
              <NativeSelect
                id="menu-parent"
                value={form.data.parent_id}
                onChange={(e) => handleParentChange(e.target.value)}
                disabled={Boolean(editingMenu && editingMenu.children_count > 0)}
              >
                <option value="">Menu Utama (Root)</option>
                {availableParents.map((parent) => (
                  <option key={parent.id} value={String(parent.id)}>
                    {parent.group_label} / {parent.title}
                  </option>
                ))}
              </NativeSelect>
              {editingMenu && editingMenu.children_count > 0 && (
                <p className="text-xs text-muted-foreground">
                  Menu ini memiliki {editingMenu.children_count} submenu sehingga
                  tetap menjadi Menu Utama.
                </p>
              )}
            </div>

            {selectedParent ? (
              <div className="rounded-lg border border-border/80 bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
                Grup mengikuti induk:{" "}
                <span className="font-semibold text-foreground">
                  {selectedParent.group_label}
                </span>{" "}
                (urutan grup {selectedParent.group_order}).
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="menu-group">Grup Sidebar</Label>
                  <Input
                    id="menu-group"
                    required
                    list="menu-group-suggestions"
                    value={form.data.group_label}
                    onChange={(e) => form.setData("group_label", e.target.value)}
                    placeholder="Contoh: Master Data"
                    aria-invalid={Boolean(form.errors.group_label)}
                  />
                  <datalist id="menu-group-suggestions">
                    {groupLabels.map((label) => (
                      <option key={label} value={label} />
                    ))}
                  </datalist>
                  {form.errors.group_label && (
                    <p className="text-xs text-destructive">
                      {form.errors.group_label}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="menu-group-order">Urutan Grup</Label>
                  <Input
                    id="menu-group-order"
                    type="number"
                    min={0}
                    max={9999}
                    required
                    value={form.data.group_order}
                    onChange={(e) =>
                      form.setData("group_order", Number(e.target.value))
                    }
                  />
                </div>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="menu-title">Judul Menu</Label>
                <Input
                  id="menu-title"
                  required
                  value={form.data.title}
                  onChange={(e) => form.setData("title", e.target.value)}
                  placeholder="Contoh: Perusahaan (PT)"
                  aria-invalid={Boolean(form.errors.title)}
                />
                {form.errors.title && (
                  <p className="text-xs text-destructive">
                    {form.errors.title}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="menu-sort-order">Urutan Menu</Label>
                <Input
                  id="menu-sort-order"
                  type="number"
                  min={0}
                  max={9999}
                  required
                  value={form.data.sort_order}
                  onChange={(e) =>
                    form.setData("sort_order", Number(e.target.value))
                  }
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="menu-url">URL Tujuan</Label>
                <Input
                  id="menu-url"
                  required
                  value={form.data.url}
                  onChange={(e) => form.setData("url", e.target.value)}
                  placeholder="/master/companies"
                  aria-invalid={Boolean(form.errors.url)}
                />
                {form.errors.url && (
                  <p className="text-xs text-destructive">{form.errors.url}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="menu-permission">Permission Akses</Label>
                <NativeSelect
                  id="menu-permission"
                  value={form.data.permission_name}
                  onChange={(e) =>
                    form.setData("permission_name", e.target.value)
                  }
                >
                  <option value="">Semua User Login</option>
                  {permissions.map((perm) => (
                    <option key={perm} value={perm}>
                      {perm}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </div>

            {!selectedParent && (
              <div className="space-y-2">
                <Label>Icon Menu</Label>
                <div className="grid grid-cols-4 gap-1.5 rounded-lg border border-border/80 bg-muted/20 p-2 sm:grid-cols-6">
                  {MENU_ICON_OPTIONS.map((option) => {
                    const Icon = option.icon
                    const isSelected = form.data.icon === option.value
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => form.setData("icon", option.value)}
                        className={`flex flex-col items-center gap-1 rounded-md border px-1.5 py-2 text-[10px] transition-colors ${
                          isSelected
                            ? "border-[#092f60] bg-[#092f60] text-white dark:border-[#3894e0] dark:bg-[#1773b8]"
                            : "border-transparent bg-background text-muted-foreground hover:border-border hover:text-foreground"
                        }`}
                      >
                        <Icon aria-hidden="true" className="size-4" />
                        <span className="truncate max-w-full">
                          {option.label}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between rounded-lg border border-border/80 px-3 py-2.5">
              <div>
                <Label htmlFor="menu-active" className="text-sm font-medium">
                  Tampilkan di Sidebar
                </Label>
                <p className="text-xs text-muted-foreground">
                  Menu nonaktif disembunyikan dari sidebar seluruh pengguna.
                </p>
              </div>
              <Switch
                id="menu-active"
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
                {form.processing ? "Menyimpan..." : "Simpan Menu"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(deletingMenu)}
        onOpenChange={(open) => {
          if (!open) setDeletingMenu(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Menu Sidebar?</AlertDialogTitle>
            <AlertDialogDescription>
              Menu{" "}
              <span className="font-semibold text-foreground">
                {deletingMenu?.title}
              </span>{" "}
              ({deletingMenu?.url}) akan dihapus dari navigasi sidebar.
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
