import {
  BriefcaseIcon,
  Building2Icon,
  CalculatorIcon,
  CpuIcon,
  DatabaseIcon,
  FactoryIcon,
  FileTextIcon,
  FolderIcon,
  GitBranchIcon,
  HardHatIcon,
  KeyRoundIcon,
  LandmarkIcon,
  LayersIcon,
  LayoutDashboardIcon,
  ListTreeIcon,
  SettingsIcon,
  ShieldCheckIcon,
  ShieldIcon,
  TruckIcon,
  UserCheckIcon,
  UsersIcon,
  WalletIcon,
  WarehouseIcon,
  type LucideIcon,
} from "lucide-react"

export interface MenuIconOption {
  value: string
  label: string
  icon: LucideIcon
}

export const MENU_ICON_OPTIONS: readonly MenuIconOption[] = [
  { value: "layout-dashboard", label: "Beranda", icon: LayoutDashboardIcon },
  { value: "users", label: "Pengguna", icon: UsersIcon },
  { value: "shield", label: "Role", icon: ShieldIcon },
  { value: "shield-check", label: "Keamanan", icon: ShieldCheckIcon },
  { value: "list-tree", label: "Menu", icon: ListTreeIcon },
  { value: "key-round", label: "Permission", icon: KeyRoundIcon },
  { value: "database", label: "Master Data", icon: DatabaseIcon },
  { value: "building-2", label: "Perusahaan", icon: Building2Icon },
  { value: "git-branch", label: "Cabang", icon: GitBranchIcon },
  { value: "layers", label: "Divisi", icon: LayersIcon },
  { value: "landmark", label: "Bank", icon: LandmarkIcon },
  { value: "wallet", label: "Kas", icon: WalletIcon },
  { value: "calculator", label: "Accounting", icon: CalculatorIcon },
  { value: "user-check", label: "HRGA", icon: UserCheckIcon },
  { value: "hard-hat", label: "HSE", icon: HardHatIcon },
  { value: "truck", label: "Transport", icon: TruckIcon },
  { value: "warehouse", label: "Warehouse", icon: WarehouseIcon },
  { value: "briefcase", label: "Marketing", icon: BriefcaseIcon },
  { value: "factory", label: "Production", icon: FactoryIcon },
  { value: "cpu", label: "IT", icon: CpuIcon },
  { value: "folder", label: "Folder", icon: FolderIcon },
  { value: "file-text", label: "Dokumen", icon: FileTextIcon },
  { value: "settings", label: "Pengaturan", icon: SettingsIcon },
] as const

const ICON_MAP: Record<string, LucideIcon> = Object.fromEntries(
  MENU_ICON_OPTIONS.map((option) => [option.value, option.icon])
)

export function getMenuIcon(name?: string | null): LucideIcon | null {
  if (!name) return null
  return ICON_MAP[name] ?? null
}
