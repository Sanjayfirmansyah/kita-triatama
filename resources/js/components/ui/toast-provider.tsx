import * as React from "react"
import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  InfoIcon,
  XCircleIcon,
  XIcon,
} from "lucide-react"

export type ToastVariant = "success" | "error" | "warning" | "info"

export interface ToastItem {
  id: number
  variant: ToastVariant
  title: string
  message: string
  duration: number
}

interface ToastContextValue {
  notify: (variant: ToastVariant, message: string, title?: string, duration?: number) => void
  dismiss: (id: number) => void
}

const ToastContext = React.createContext<ToastContextValue | undefined>(undefined)

const DEFAULT_TITLES: Record<ToastVariant, string> = {
  success: "Berhasil",
  error: "Gagal",
  warning: "Peringatan",
  info: "Informasi",
}

const VARIANT_STYLES: Record<
  ToastVariant,
  {
    icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>
    iconWrap: string
    titleText: string
    barBg: string
    border: string
  }
> = {
  success: {
    icon: CheckCircle2Icon,
    iconWrap: "bg-[#159c9b]/14 text-[#0f766e] dark:bg-[#2ec4c2]/20 dark:text-[#5eead4]",
    titleText: "text-[#0f766e] dark:text-[#5eead4]",
    barBg: "bg-[#159c9b]",
    border: "border-[#159c9b]/35 dark:border-[#2ec4c2]/35",
  },
  error: {
    icon: XCircleIcon,
    iconWrap: "bg-[#d9383a]/12 text-[#b91c1c] dark:bg-[#e55353]/20 dark:text-[#fca5a5]",
    titleText: "text-[#b91c1c] dark:text-[#fca5a5]",
    barBg: "bg-[#d9383a]",
    border: "border-[#d9383a]/35 dark:border-[#e55353]/35",
  },
  warning: {
    icon: AlertTriangleIcon,
    iconWrap: "bg-[#f5b313]/18 text-[#925e00] dark:bg-[#f5b313]/20 dark:text-[#fcd34d]",
    titleText: "text-[#925e00] dark:text-[#fcd34d]",
    barBg: "bg-[#f5b313]",
    border: "border-[#f5b313]/45 dark:border-[#f5b313]/40",
  },
  info: {
    icon: InfoIcon,
    iconWrap: "bg-[#07539a]/12 text-[#07539a] dark:bg-[#3894e0]/20 dark:text-[#7dd3fc]",
    titleText: "text-[#092f60] dark:text-[#7dd3fc]",
    barBg: "bg-[#07539a]",
    border: "border-[#07539a]/35 dark:border-[#3894e0]/35",
  },
}

function ToastCard({
  toast,
  onDismiss,
}: {
  toast: ToastItem
  onDismiss: (id: number) => void
}) {
  const [paused, setPaused] = React.useState(false)
  const remainingRef = React.useRef(toast.duration)
  const startedAtRef = React.useRef<number>(Date.now())

  React.useEffect(() => {
    if (paused) return
    startedAtRef.current = Date.now()
    const timer = window.setTimeout(() => {
      onDismiss(toast.id)
    }, remainingRef.current)

    return () => {
      window.clearTimeout(timer)
      const elapsed = Date.now() - startedAtRef.current
      remainingRef.current = Math.max(200, remainingRef.current - elapsed)
    }
  }, [onDismiss, paused, toast.id])

  const style = VARIANT_STYLES[toast.variant]
  const Icon = style.icon

  return (
    <div
      role={toast.variant === "error" ? "alert" : "status"}
      aria-live={toast.variant === "error" ? "assertive" : "polite"}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className={`kita-toast-in pointer-events-auto relative overflow-hidden rounded-xl border bg-card/98 shadow-[0_14px_34px_rgba(9,47,96,0.16)] backdrop-blur-sm dark:bg-[#142b46]/98 dark:shadow-[0_16px_38px_rgba(0,0,0,0.45)] ${style.border}`}
    >
      <div className="flex items-start gap-3 p-3.5 pr-2.5">
        <div
          className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg ${style.iconWrap}`}
        >
          <Icon className="size-4" aria-hidden={true} />
        </div>

        <div className="min-w-0 flex-1 space-y-0.5 pt-0.5">
          <div className={`text-xs font-bold leading-tight ${style.titleText}`}>
            {toast.title}
          </div>
          <p className="text-xs leading-relaxed text-[#142b49] dark:text-[#e8f0fa]">
            {toast.message}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onDismiss(toast.id)}
          aria-label="Tutup notifikasi"
          className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-[#475d75] transition-colors hover:bg-muted hover:text-[#092f60] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4386c4] dark:text-[#9fb3c8] dark:hover:text-white"
        >
          <XIcon className="size-4" aria-hidden="true" />
        </button>
      </div>

      {/* Countdown bar at bottom edge (pauses on hover/focus) */}
      <div className="h-[3px] w-full bg-muted/70 dark:bg-[#0d2037]">
        <div
          className={`kita-toast-progress h-full origin-left ${style.barBg}`}
          style={{
            animationDuration: `${toast.duration}ms`,
            animationPlayState: paused ? "paused" : "running",
          }}
        />
      </div>
    </div>
  )
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<ToastItem[]>([])
  const seqRef = React.useRef(1)

  const dismiss = React.useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const notify = React.useCallback(
    (variant: ToastVariant, message: string, title?: string, duration = 4500) => {
      const trimmed = message.trim()
      if (!trimmed) return
      const id = seqRef.current++
      setToasts((prev) => [
        ...prev.slice(-3),
        {
          id,
          variant,
          title: title || DEFAULT_TITLES[variant],
          message: trimmed,
          duration,
        },
      ])
    },
    []
  )

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setToasts((prev) => prev.slice(0, -1))
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  const value = React.useMemo(() => ({ notify, dismiss }), [dismiss, notify])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-label="Notifikasi"
        className="no-print pointer-events-none fixed top-4 right-4 z-[60] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2.5"
      >
        {toasts.map((t) => (
          <ToastCard key={t.id} toast={t} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = React.useContext(ToastContext)
  if (!ctx) {
    throw new Error("useToast must be used within ToastProvider")
  }
  return ctx
}
