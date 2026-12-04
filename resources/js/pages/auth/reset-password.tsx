import * as React from "react"
import { useForm } from "@inertiajs/react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { AuthLayout } from "@/layouts/auth-layout"

export default function ResetPasswordPage({
  email,
  token,
}: {
  email: string
  token: string
}) {
  const { data, setData, post, processing, errors } = useForm({
    token,
    email,
    password: "",
    password_confirmation: "",
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    post("/reset-password")
  }

  return (
    <AuthLayout
      kicker="Account recovery"
      title="Buat Password Baru"
      description="Masukkan password baru untuk akun Anda."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            value={data.email}
            onChange={(e) => setData("email", e.target.value)}
          />
          {errors.email && (
            <p className="text-xs text-destructive">{errors.email}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="password">Password Baru</Label>
          <Input
            id="password"
            type="password"
            value={data.password}
            onChange={(e) => setData("password", e.target.value)}
            autoFocus
          />
          {errors.password && (
            <p className="text-xs text-destructive">{errors.password}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="password_confirmation">Konfirmasi Password</Label>
          <Input
            id="password_confirmation"
            type="password"
            value={data.password_confirmation}
            onChange={(e) =>
              setData("password_confirmation", e.target.value)
            }
          />
        </div>

        <Button type="submit" className="w-full" disabled={processing}>
          {processing ? "Menyimpan..." : "Simpan Password"}
        </Button>
      </form>
    </AuthLayout>
  )
}
