import * as React from "react"
import { Link, useForm, usePage } from "@inertiajs/react"
import {
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  MailIcon,
  ShieldCheckIcon,
} from "lucide-react"
import { z } from "zod"

import { LoginSplashScreen } from "@/components/auth/login-splash-screen"
import { AuthLayout } from "@/layouts/auth-layout"
import type { SharedProps } from "@/types"

const loginSchema = z.object({
  email: z.string().email("Format email tidak valid."),
  password: z.string().min(1, "Password wajib diisi."),
})

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: { sitekey: string; callback: (token: string) => void }
      ) => string
    }
  }
}

export default function LoginPage() {
  const { turnstileSiteKey, flash } = usePage<SharedProps>().props
  const turnstileRef = React.useRef<HTMLDivElement>(null)
  const [showPassword, setShowPassword] = React.useState(false)
  const [clientErrors, setClientErrors] = React.useState<{
    email?: string
    password?: string
  }>({})

  const { data, setData, post, processing, errors } = useForm({
    email: "",
    password: "",
    remember: false,
    cf_turnstile_response: "",
  })

  React.useEffect(() => {
    if (!turnstileSiteKey || !turnstileRef.current) return

    const renderWidget = () => {
      if (window.turnstile && turnstileRef.current) {
        turnstileRef.current.innerHTML = ""
        window.turnstile.render(turnstileRef.current, {
          sitekey: turnstileSiteKey,
          callback: (token: string) => setData("cf_turnstile_response", token),
        })
      }
    }

    if (window.turnstile) {
      renderWidget()
      return
    }

    const script = document.createElement("script")
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
    script.async = true
    script.defer = true
    script.onload = renderWidget
    document.head.appendChild(script)
  }, [turnstileSiteKey, setData])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const parsed = loginSchema.safeParse({
      email: data.email,
      password: data.password,
    })

    if (!parsed.success) {
      const fieldErrors = parsed.error.flatten().fieldErrors
      setClientErrors({
        email: fieldErrors.email?.[0],
        password: fieldErrors.password?.[0],
      })
      return
    }

    setClientErrors({})
    post("/login", {
      onError: () => setData("password", ""),
    })
  }

  const otherErrors = Object.entries(errors)
    .filter(([key]) => !["email", "password", "cf_turnstile_response"].includes(key))
    .map(([, message]) => message)

  const hasInitialFeedback = React.useMemo(
    () => Object.keys(errors).length > 0 || Boolean(flash.status),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  )

  return (
    <>
      <LoginSplashScreen skip={hasInitialFeedback} />
      <AuthLayout
        title="Masuk ke KITA ERP"
        description="Gunakan akun internal perusahaan untuk melanjutkan."
      >
        {flash.status && (
          <div className="mb-5 rounded-[10px] border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">
            {flash.status}
          </div>
        )}

        {otherErrors.length > 0 && (
          <div
            role="alert"
            className="mb-5 rounded-[10px] border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive"
          >
            {otherErrors[0]}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="mb-4">
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="email"
                className="block text-[13px] font-bold text-[#1b3555] dark:text-[#edf5ff]"
              >
                Email
              </label>
            </div>
            <div className="relative">
              <MailIcon
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3.5 size-[17px] -translate-y-1/2 text-[#8294aa]"
              />
              <input
                id="email"
                name="email"
                type="email"
                value={data.email}
                onChange={(e) => setData("email", e.target.value)}
                placeholder="nama@triatama.id"
                autoComplete="username"
                autoFocus
                className="block h-[46px] w-full rounded-[12px] border border-[#d7e1ed] bg-[#fbfdff] pr-4 pl-[42px] text-sm text-[#183451] transition-all outline-none placeholder:text-[#9aa9ba] focus:border-[#4386c4] focus:bg-white focus:shadow-[0_0_0_4px_rgba(31,112,181,0.11)] dark:border-[#36516f] dark:bg-[#10243b] dark:text-[#f1f6fc] dark:placeholder:text-[#7e94ad] dark:focus:border-[#4386c4] dark:focus:bg-[#122943]"
              />
            </div>
            {(clientErrors.email || errors.email) && (
              <p className="mt-1 text-xs text-destructive">
                {clientErrors.email || errors.email}
              </p>
            )}
          </div>

          <div className="mb-4">
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="password"
                className="block text-[13px] font-bold text-[#1b3555] dark:text-[#edf5ff]"
              >
                Password
              </label>
              <Link
                href="/forgot-password"
                className="text-xs font-semibold text-[#07539a] hover:underline dark:text-[#5fb3f6]"
              >
                Lupa password?
              </Link>
            </div>
            <div className="relative">
              <LockIcon
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3.5 size-[17px] -translate-y-1/2 text-[#8294aa]"
              />
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                value={data.password}
                onChange={(e) => setData("password", e.target.value)}
                placeholder="Masukkan password"
                autoComplete="current-password"
                className="block h-[46px] w-full rounded-[12px] border border-[#d7e1ed] bg-[#fbfdff] pr-11 pl-[42px] text-sm text-[#183451] transition-all outline-none placeholder:text-[#9aa9ba] focus:border-[#4386c4] focus:bg-white focus:shadow-[0_0_0_4px_rgba(31,112,181,0.11)] dark:border-[#36516f] dark:bg-[#10243b] dark:text-[#f1f6fc] dark:placeholder:text-[#7e94ad] dark:focus:border-[#4386c4] dark:focus:bg-[#122943]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={
                  showPassword ? "Sembunyikan password" : "Tampilkan password"
                }
                title={
                  showPassword ? "Sembunyikan password" : "Tampilkan password"
                }
                className="absolute top-1/2 right-[7px] grid size-[34px] -translate-y-1/2 cursor-pointer place-items-center rounded-[8px] text-[#8294aa] transition-colors hover:bg-[#edf4fb] hover:text-[#092f60] dark:hover:bg-white/10 dark:hover:text-white"
              >
                {showPassword ? (
                  <EyeOffIcon className="size-[18px]" aria-hidden="true" />
                ) : (
                  <EyeIcon className="size-[18px]" aria-hidden="true" />
                )}
              </button>
            </div>
            {(clientErrors.password || errors.password) && (
              <p className="mt-1 text-xs text-destructive">
                {clientErrors.password || errors.password}
              </p>
            )}
          </div>

          <label className="mb-4 inline-flex cursor-pointer items-center gap-2 text-[13px] text-[#52677f] select-none dark:text-[#a8b8ca]">
            <input
              id="remember"
              name="remember"
              type="checkbox"
              checked={data.remember}
              onChange={(e) => setData("remember", e.target.checked)}
              className="size-4 cursor-pointer accent-[#07539a]"
            />
            <span>Ingat sesi saya</span>
          </label>

          {turnstileSiteKey && (
            <div className="mb-4 space-y-1">
              <div ref={turnstileRef} />
              {errors.cf_turnstile_response && (
                <p className="text-xs text-destructive">
                  {errors.cf_turnstile_response}
                </p>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={processing}
            className="kita-submit-btn flex h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-[12px] text-sm font-bold tracking-[0.2px] text-white transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <span>{processing ? "Memproses..." : "Masuk ke Dashboard"}</span>
            {!processing && <span aria-hidden="true">&rarr;</span>}
          </button>

          <div className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-[#8795a6] dark:text-[#a8b8ca]">
            <ShieldCheckIcon
              className="size-3.5 shrink-0 text-[#159c9b]"
              aria-hidden="true"
            />
            <span>Akses terbatas untuk karyawan Triatama Group</span>
          </div>
        </form>
      </AuthLayout>
    </>
  )
}
