import { createColumnHelper } from "@tanstack/react-table"

import {
  DataTable,
  type DataTableFeatures,
} from "@/components/data-table/data-table"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { AppLayout } from "@/layouts/app-layout"

interface UserRow {
  id: number
  name: string
  email: string
  roles: string[]
  two_factor_enabled: boolean
  created_at: string
}

const columnHelper = createColumnHelper<DataTableFeatures, UserRow>()

const columns = [
  columnHelper.accessor("name", {
    header: "Nama",
  }),
  columnHelper.accessor("email", {
    header: "Email",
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
          <span className="text-xs text-muted-foreground">-</span>
        )}
      </div>
    ),
  }),
  columnHelper.accessor("two_factor_enabled", {
    header: "2FA",
    cell: ({ row }) => (
      <Badge variant={row.original.two_factor_enabled ? "default" : "outline"}>
        {row.original.two_factor_enabled ? "Aktif" : "Nonaktif"}
      </Badge>
    ),
  }),
  columnHelper.accessor("created_at", {
    header: "Terdaftar",
  }),
]

export default function UsersIndexPage({ users }: { users: UserRow[] }) {
  return (
    <AppLayout title="Pengguna & Role">
      <Card>
        <CardHeader>
          <CardTitle>Daftar Pengguna</CardTitle>
          <CardDescription>
            Direktori pengguna dikelola oleh modul Core dengan Spatie Permission
            dan TanStack Table.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable
            tableKey="core-users-table"
            columns={columns}
            data={users}
            searchPlaceholder="Cari nama atau email..."
          />
        </CardContent>
      </Card>
    </AppLayout>
  )
}
