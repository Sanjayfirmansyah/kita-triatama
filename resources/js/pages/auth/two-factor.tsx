import * as React from "react"
import { useForm } from "@inertiajs/react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { AuthLayout } from "@/layouts/auth-layout"

export default function TwoFactorChallengePage() {
  const [useRecovery, setUseRecovery] = React.useState(false)
  const { data, setData, post, processing, errors } = useForm({
    code: "",
    recovery_code: "",
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    post("/two-factor-challenge")
  }

  return (
    <AuthLayout
      kicker="Two-factor security"
      title="Verifikasi 2FA"
      description={
        useRecovery
          ? "Masukkan salah satu kode pemulihan darurat Anda."
          : "Masukkan 6 digit kode dari aplikasi authenticator Anda."
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {!useRecovery ? (
          <div className="space-y-1.5">
            <Label htmlFor="code">Kode Authenticator</Label>
            <Input
              id="code"
              inputMode="numeric"
              value={data.code}
              onChange={(e) => setData("code", e.target.value)}
              placeholder="000000"
              autoComplete="one-time-code"
              autoFocus
            />
            {errors.code && (
              <p className="text-xs text-destructive">{errors.code}</p>
            )}
          </div>
        ) : (
          <div className="space-y-1.5">
            <Label htmlFor="recovery_code">Kode Pemulihan</Label>
            <Input
              id="recovery_code"
              value={data.recovery_code}
              onChange={(e) => setData("recovery_code", e.target.value)}
              autoComplete="one-time-code"
              autoFocus
            />
            {errors.recovery_code && (
              <p className="text-xs text-destructive">
                {errors.recovery_code}
              </p>
            )}
          </div>
        )}

        <Button type="submit" className="w-full" disabled={processing}>
          {processing ? "Memverifikasi..." : "Verifikasi"}
        </Button>

        <button
          type="button"
          onClick={() => {
            setUseRecovery((v) => !v)
            setData("code", "")
            setData("recovery_code", "")
          }}
          className="w-full cursor-pointer text-center text-xs text-muted-foreground hover:text-foreground"
        >
          {useRecovery
            ? "Gunakan kode authenticator"
            : "Gunakan kode pemulihan"}
        </button>
      </form>
    </AuthLayout>
  )
}
