import * as React from "react"
import { Head } from "@inertiajs/react"
import {
  BriefcaseIcon,
  BarChart3Icon,
  CogIcon,
  MoonIcon,
  SendIcon,
  SunIcon,
  TruckIcon,
  UsersIcon,
  WarehouseIcon,
} from "lucide-react"

import { useTheme } from "@/components/ui/theme-provider"

interface AuthLayoutProps {
  title: string
  kicker?: string
  description?: string
  children: React.ReactNode
}

const erpModules = [
  { name: "Accounting", icon: BriefcaseIcon },
  { name: "HRGA", icon: BarChart3Icon },
  { name: "HSE", icon: CogIcon },
  { name: "Transport", icon: TruckIcon },
  { name: "Warehouse", icon: WarehouseIcon },
  { name: "Marketing", icon: SendIcon },
  { name: "Production", icon: UsersIcon },
] as const

export function AuthLayout({
  title,
  kicker,
  description,
  children,
}: AuthLayoutProps) {
  const { theme, setTheme } = useTheme()

  const toggleTheme = () => {
    const isCurrentlyDark =
      theme === "dark" ||
      (theme === "system" &&
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches)

    setTheme(isCurrentlyDark ? "light" : "dark")
  }

  return (
    <>
      <Head title={title} />
      <main className="kita-auth-page">
        <section className="kita-brand-panel" aria-label="Informasi KITA ERP">
          <div className="mx-auto w-full max-w-[620px]">
            <div className="mb-6 max-w-[230px] sm:mb-8 sm:max-w-[260px]">
              <img
                src="/images/brand/logo-landscape-light.jpg"
                alt="KITA by Triatama Group"
                width={1376}
                height={768}
                fetchPriority="high"
                className="block h-auto w-full object-contain mix-blend-multiply dark:hidden"
              />
              <div className="hidden overflow-hidden rounded-2xl bg-[#1F2935] px-3 py-1.5 ring-1 ring-white/12 dark:block">
                <img
                  src="/images/brand/logo-landscape-dark.jpg"
                  alt="KITA by Triatama Group"
                  width={1376}
                  height={768}
                  fetchPriority="high"
                  className="block h-auto w-full object-contain"
                />
              </div>
            </div>

            <div className="flex items-center gap-2.5 text-[11px] font-extrabold tracking-[2px] text-[#07539a] uppercase dark:text-[#4dd0cf]">
              <span
                aria-hidden="true"
                className="h-[3px] w-[38px] shrink-0 rounded-full bg-[#f5b313]"
              />
              <span>Triatama Group &middot; Internal Platform</span>
            </div>

            <h1 className="mt-3 mb-2.5 max-w-[560px] text-[28px] leading-[1.12] font-bold tracking-[-1.2px] text-[#0c2f59] sm:text-[clamp(28px,2.9vw,42px)] dark:text-[#eef5ff]">
              Sistem ERP Terpadu Satu Pintu
            </h1>

            <p className="max-w-[530px] text-sm leading-[1.65] text-[#4d6681] sm:text-[15px] dark:text-[#a9bdd4]">
              Pengelolaan operasional, keuangan, dan sumber daya secara lintas
              entitas perusahaan dalam satu platform internal.
            </p>

            <div
              className="mt-5 flex max-w-[550px] flex-wrap gap-2 sm:mt-6 sm:gap-2.5"
              aria-label="Modul ERP"
            >
              {erpModules.map(({ name, icon: Icon }) => (
                <span
                  key={name}
                  className="inline-flex items-center gap-2 rounded-[12px] border border-white/90 bg-white/60 px-3 py-2 text-xs font-semibold text-[#15385f] shadow-[0_5px_13px_rgba(28,75,121,0.06)] backdrop-blur-sm sm:px-3.5 sm:py-2.5 sm:text-[13px] dark:border-white/12 dark:bg-white/[0.07] dark:text-[#e4effc] dark:shadow-none"
                >
                  <Icon
                    className="size-4 shrink-0 text-[#07539a] dark:text-[#4dd0cf]"
                    aria-hidden="true"
                  />
                  {name}
                </span>
              ))}
            </div>
          </div>

          <div className="absolute bottom-[20px] left-[clamp(32px,6vw,96px)] z-[2] hidden text-xs tracking-[0.3px] text-white/90 min-[901px]:block">
            KITA ERP &nbsp;&middot;&nbsp; INTERNAL ACCESS
          </div>
        </section>

        <section className="kita-login-panel" aria-label="Form autentikasi">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Ubah tema"
            title="Ubah tema"
            className="absolute top-5 right-5 grid size-[38px] cursor-pointer place-items-center rounded-full border border-[#dce5ef] bg-white text-[#092f60] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_7px_18px_rgba(0,0,0,0.08)] sm:top-6 sm:right-7 sm:size-[40px] dark:border-[#36516f] dark:bg-[#17314e] dark:text-[#f5c54e]"
          >
            <SunIcon className="block size-[18px] dark:hidden" aria-hidden="true" />
            <MoonIcon className="hidden size-[18px] dark:block" aria-hidden="true" />
          </button>

          <div className="w-full max-w-[460px]">
            <header className="mb-5">
              {kicker && (
                <div className="mb-2 text-[11px] font-extrabold tracking-[1.8px] text-[#159c9b] uppercase">
                  {kicker}
                </div>
              )}
              <h2 className="mb-1.5 text-[25px] font-bold tracking-[-0.7px] text-[#102e53] sm:text-[28px] dark:text-[#edf5ff]">
                {title}
              </h2>
              {description && (
                <p className="text-[13px] leading-relaxed text-[#68788d] sm:text-sm dark:text-[#a9b8ca]">
                  {description}
                </p>
              )}
            </header>

            <div className="kita-login-card">{children}</div>
          </div>

          <div className="absolute right-6 bottom-4 left-6 text-center text-[11px] text-[#9aa6b5] dark:text-[#7f93ab]">
            &copy; {new Date().getFullYear()} Triatama Group. Semua hak dilindungi.
          </div>
        </section>
      </main>
    </>
  )
}
