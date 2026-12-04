import { Link, usePage } from "@inertiajs/react"
import { ActivityIcon, KeyRoundIcon, ShieldIcon, UsersIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { AppLayout } from "@/layouts/app-layout"
import type { SharedProps } from "@/types"

interface DashboardProps {
  stats: {
    users: number
    roles: number
    permissions: number
    activities: number
  }
  modules: Array<{
    key: string
    name: string
    prefix: string
    status: string
    description: string
  }>
  recentActivities: Array<{
    id: number
    description: string
    event: string
    causer: string
    created_at: string
  }>
}

export default function DashboardPage({
  stats,
  modules,
  recentActivities,
}: DashboardProps) {
  const { auth } = usePage<SharedProps>().props

  const statCards = [
    {
      label: "Pengguna",
      value: stats.users,
      icon: UsersIcon,
      accent:
        "bg-[#092f60]/10 text-[#092f60] dark:bg-[#3894e0]/20 dark:text-[#6db8f7]",
    },
    {
      label: "Role RBAC",
      value: stats.roles,
      icon: ShieldIcon,
      accent:
        "bg-[#07539a]/10 text-[#07539a] dark:bg-[#3894e0]/20 dark:text-[#6db8f7]",
    },
    {
      label: "Permission",
      value: stats.permissions,
      icon: KeyRoundIcon,
      accent:
        "bg-[#159c9b]/12 text-[#159c9b] dark:bg-[#2ec4c2]/20 dark:text-[#4dd0cf]",
    },
    {
      label: "Log Aktivitas",
      value: stats.activities,
      icon: ActivityIcon,
      accent:
        "bg-[#f5b313]/15 text-[#9c6f00] dark:bg-[#f5b313]/20 dark:text-[#f5c54e]",
    },
  ]

  return (
    <AppLayout title="Beranda">
      <div className="space-y-6">
        <div className="relative overflow-hidden rounded-2xl border border-[#cfe0f2] bg-gradient-to-br from-[#e7f2ff] via-[#eef6ff] to-white p-5 sm:p-6 dark:border-[#29435f] dark:from-[#0f2947] dark:via-[#142b46] dark:to-[#10243b]">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2 text-[11px] font-extrabold tracking-[1.6px] text-[#07539a] uppercase dark:text-[#4dd0cf]">
              <span
                aria-hidden="true"
                className="h-[3px] w-7 rounded-full bg-[#f5b313]"
              />
              <span>Triatama Group &middot; KITA ERP</span>
            </div>
            <h2 className="text-xl font-bold tracking-tight text-[#092f60] sm:text-2xl dark:text-[#edf5ff]">
              Selamat datang{auth.user?.name ? `, ${auth.user.name}` : ""}
            </h2>
            <p className="max-w-2xl text-sm text-[#4d6681] dark:text-[#9fb3c8]">
              Ringkasan akses sistem, daftar modul ERP, dan catatan aktivitas
              terbaru.
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {statCards.map(({ label, value, icon: Icon, accent }) => (
            <Card
              key={label}
              className="border-border/80 shadow-[0_6px_20px_rgba(12,45,83,0.04)] dark:shadow-none"
            >
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription className="font-medium">
                  {label}
                </CardDescription>
                <div
                  className={`flex size-8 items-center justify-center rounded-lg ${accent}`}
                >
                  <Icon className="size-4" aria-hidden="true" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold tracking-tight text-[#092f60] dark:text-[#edf5ff]">
                  {value}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="border-border/80 shadow-[0_6px_20px_rgba(12,45,83,0.04)] lg:col-span-2 dark:shadow-none">
            <CardHeader>
              <CardTitle className="text-[#092f60] dark:text-[#edf5ff]">
                Arsitektur Modul ERP
              </CardTitle>
              <CardDescription>
                Struktur Modular Monolith di app/Modules siap migrasi bertahap
                dari w131.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 sm:grid-cols-2">
                {modules.map((mod) => (
                  <Link
                    key={mod.key}
                    href={mod.key === "core" ? "/core/users" : mod.prefix}
                    className="flex flex-col gap-1.5 rounded-xl border border-border/80 bg-background/50 p-3.5 transition-all hover:border-[#4386c4]/60 hover:bg-[#e9f2fc]/60 dark:bg-[#10243b]/60 dark:hover:border-[#4386c4]/60 dark:hover:bg-[#17314e]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#092f60] dark:text-[#edf5ff]">
                        {mod.name}
                      </span>
                      <Badge
                        variant={
                          mod.status === "active" ? "default" : "secondary"
                        }
                        className={
                          mod.status === "active"
                            ? "bg-[#159c9b] text-white hover:bg-[#159c9b]"
                            : undefined
                        }
                      >
                        {mod.status === "active" ? "Aktif" : "Kerangka"}
                      </Badge>
                    </div>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {mod.description}
                    </p>
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/80 shadow-[0_6px_20px_rgba(12,45,83,0.04)] dark:shadow-none">
            <CardHeader>
              <CardTitle className="text-[#092f60] dark:text-[#edf5ff]">
                Aktivitas Terbaru
              </CardTitle>
              <CardDescription>Spatie Activitylog</CardDescription>
            </CardHeader>
            <CardContent>
              {recentActivities.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Belum ada catatan aktivitas.
                </p>
              ) : (
                <div className="space-y-3">
                  {recentActivities.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-col gap-0.5 border-b border-border/70 pb-2.5 last:border-0 last:pb-0"
                    >
                      <span className="text-sm font-medium text-[#142b49] dark:text-[#edf5ff]">
                        {item.description}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {item.causer} &middot; {item.created_at}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppLayout>
  )
}
