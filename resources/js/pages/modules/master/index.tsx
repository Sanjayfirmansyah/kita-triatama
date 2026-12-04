import { Link } from "@inertiajs/react"
import {
  Building2Icon,
  ChevronRightIcon,
  GitBranchIcon,
  LandmarkIcon,
  LayersIcon,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { AppLayout } from "@/layouts/app-layout"

interface MasterIndexProps {
  counts: {
    companies: number
    branches: number
    departments: number
    bank_accounts: number
  }
  access: {
    companies: boolean
    branches: boolean
    departments: boolean
    bank_accounts: boolean
  }
}

export default function MasterIndexPage({ counts, access }: MasterIndexProps) {
  const items = [
    {
      key: "companies" as const,
      title: "Perusahaan (PT)",
      description:
        "Entitas badan hukum Multi-PT seperti PT Artama Sentosa Indonesia, PT Triata Mulia Indonesia, NPWP, dan prefix legacy.",
      count: counts.companies,
      unit: "entitas",
      href: "/master/companies",
      icon: Building2Icon,
      accent:
        "bg-[#092f60]/10 text-[#092f60] dark:bg-[#3894e0]/20 dark:text-[#6db8f7]",
      allowed: access.companies,
    },
    {
      key: "branches" as const,
      title: "Cabang",
      description:
        "Daftar cabang operasional per PT beserta mode pajak (Pajak / Non-Pajak) dan alamat lokasi.",
      count: counts.branches,
      unit: "cabang",
      href: "/master/branches",
      icon: GitBranchIcon,
      accent:
        "bg-[#07539a]/10 text-[#07539a] dark:bg-[#3894e0]/20 dark:text-[#6db8f7]",
      allowed: access.branches,
    },
    {
      key: "departments" as const,
      title: "Divisi & Departemen",
      description:
        "Struktur unit kerja lintas PT maupun khusus entitas tertentu untuk klasifikasi pengguna dan biaya.",
      count: counts.departments,
      unit: "divisi",
      href: "/master/departments",
      icon: LayersIcon,
      accent:
        "bg-[#159c9b]/12 text-[#159c9b] dark:bg-[#2ec4c2]/20 dark:text-[#4dd0cf]",
      allowed: access.departments,
    },
    {
      key: "bank_accounts" as const,
      title: "Rekening Bank & Kas",
      description:
        "Referensi akun bank, kas operasional, dan petty cash per PT/cabang untuk modul pembayaran dan jurnal otomatis.",
      count: counts.bank_accounts,
      unit: "akun",
      href: "/master/bank-accounts",
      icon: LandmarkIcon,
      accent:
        "bg-[#f5b313]/15 text-[#9c6f00] dark:bg-[#f5b313]/20 dark:text-[#f5c54e]",
      allowed: access.bank_accounts,
    },
  ]

  return (
    <AppLayout title="Ringkasan Master">
      <div className="space-y-6">
        <Card className="border-border/80">
          <CardHeader>
            <CardTitle className="text-[#092f60] dark:text-[#edf5ff]">
              Pusat Master Data Organisasi
            </CardTitle>
            <CardDescription>
              Fondasi data induk satu pintu Multi-PT untuk modul Core,
              Accounting, dan operasional Triatama Group.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-2">
              {items.map((item) => {
                const Icon = item.icon
                const content = (
                  <div className="flex h-full flex-col justify-between gap-4 rounded-xl border border-border/80 bg-background/60 p-4 transition-all hover:border-[#4386c4]/60 hover:bg-[#e9f2fc]/50 dark:bg-[#10243b]/60 dark:hover:bg-[#17314e]">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div
                          className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${item.accent}`}
                        >
                          <Icon aria-hidden="true" className="size-5" />
                        </div>
                        <div>
                          <h2 className="text-sm font-semibold text-[#092f60] dark:text-[#edf5ff]">
                            {item.title}
                          </h2>
                          <div className="mt-0.5 flex items-baseline gap-1.5">
                            <span className="text-xl font-bold tracking-tight text-[#092f60] dark:text-[#edf5ff]">
                              {item.count}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {item.unit}
                            </span>
                          </div>
                        </div>
                      </div>
                      {item.allowed ? (
                        <ChevronRightIcon
                          aria-hidden="true"
                          className="size-4 text-muted-foreground"
                        />
                      ) : (
                        <Badge variant="outline">Terbatas</Badge>
                      )}
                    </div>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {item.description}
                    </p>
                  </div>
                )

                if (!item.allowed) {
                  return <div key={item.key}>{content}</div>
                }

                return (
                  <Link key={item.key} href={item.href} className="block">
                    {content}
                  </Link>
                )
              })}
            </div>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  )
}
