import {
  LayoutDashboardIcon,
  UsersIcon,
  ShieldCheckIcon,
  DatabaseIcon,
  CalculatorIcon,
  UserCheckIcon,
  HardHatIcon,
  TruckIcon,
  WarehouseIcon,
  BriefcaseIcon,
  FactoryIcon,
  CpuIcon,
} from "lucide-react"
import type { NavGroup } from "@/types"

export const navigation: readonly NavGroup[] = [
  {
    label: "Utama",
    items: [
      {
        title: "Beranda",
        url: "/dashboard",
        icon: LayoutDashboardIcon,
      },
    ],
  },
  {
    label: "Core & Keamanan",
    items: [
      {
        title: "Pengguna & Role",
        url: "/core/users",
        icon: UsersIcon,
      },
      {
        title: "Keamanan & 2FA",
        url: "/core/security",
        icon: ShieldCheckIcon,
      },
    ],
  },
  {
    label: "Modul ERP",
    items: [
      {
        title: "Master Data",
        url: "/master",
        icon: DatabaseIcon,
      },
      {
        title: "Accounting",
        url: "/accounting",
        icon: CalculatorIcon,
      },
      {
        title: "HRGA & KPI",
        url: "/hrga",
        icon: UserCheckIcon,
      },
      {
        title: "HSE",
        url: "/hse",
        icon: HardHatIcon,
      },
      {
        title: "Transport",
        url: "/transport",
        icon: TruckIcon,
      },
      {
        title: "Warehouse",
        url: "/warehouse",
        icon: WarehouseIcon,
      },
      {
        title: "Marketing",
        url: "/marketing",
        icon: BriefcaseIcon,
      },
      {
        title: "Production",
        url: "/production",
        icon: FactoryIcon,
      },
      {
        title: "IT & Integrasi",
        url: "/it",
        icon: CpuIcon,
      },
    ],
  },
] as const
