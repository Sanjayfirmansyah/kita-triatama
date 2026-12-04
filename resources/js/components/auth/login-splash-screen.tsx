import * as React from "react"

interface LoginSplashScreenProps {
  skip?: boolean
  durationMs?: number
  onFinish?: () => void
}

export function LoginSplashScreen({
  skip = false,
  durationMs = 5000,
  onFinish,
}: LoginSplashScreenProps) {
  const [phase, setPhase] = React.useState<"visible" | "fading" | "hidden">(
    skip ? "hidden" : "visible"
  )

  const dismiss = React.useCallback(() => {
    setPhase((current) => (current === "visible" ? "fading" : current))
  }, [])

  React.useEffect(() => {
    if (skip) {
      setPhase("hidden")
      return
    }

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches
    const holdTime = reducedMotion ? 1200 : durationMs

    const fadeTimer = window.setTimeout(dismiss, holdTime)

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" || event.key === "Enter" || event.key === " ") {
        dismiss()
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => {
      window.clearTimeout(fadeTimer)
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [skip, durationMs, dismiss])

  React.useEffect(() => {
    if (phase !== "fading") return

    const hideTimer = window.setTimeout(() => {
      setPhase("hidden")
      onFinish?.()
    }, 550)

    return () => window.clearTimeout(hideTimer)
  }, [phase, onFinish])

  if (phase === "hidden") {
    return null
  }

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Memuat KITA by Triatama Group"
      onClick={dismiss}
      className={[
        "fixed inset-0 z-50 flex flex-col items-center justify-center px-6 select-none",
        "bg-[#FEFEFE] text-[#1F2935] dark:bg-[#1F2935] dark:text-white",
        "transition-opacity duration-550 ease-out",
        phase === "fading" ? "pointer-events-none opacity-0" : "opacity-100",
      ].join(" ")}
    >
      <div className="flex w-full max-w-md flex-col items-center gap-6">
        <div className="splash-logo-in w-full max-w-[340px] sm:max-w-[400px]">
          <img
            src="/images/brand/logo-landscape-light.jpg"
            alt="KITA by Triatama Group"
            width={1376}
            height={768}
            fetchPriority="high"
            decoding="sync"
            className="block h-auto w-full object-contain dark:hidden"
          />
          <img
            src="/images/brand/logo-landscape-dark.jpg"
            alt="KITA by Triatama Group"
            width={1376}
            height={768}
            fetchPriority="high"
            decoding="sync"
            className="hidden h-auto w-full object-contain dark:block"
          />
        </div>

        <div className="h-1.5 w-52 overflow-hidden rounded-full bg-[#1F2935]/12 dark:bg-white/15">
          <div
            className="h-full origin-left rounded-full bg-gradient-to-r from-[#092f60] via-[#07539a] to-[#159c9b] dark:from-[#07539a] dark:via-[#159c9b] dark:to-[#4dd0cf]"
            style={{
              animation: `splash-progress ${durationMs}ms linear forwards`,
            }}
          />
        </div>

        <span className="sr-only">Memuat halaman login...</span>
      </div>
    </div>
  )
}
