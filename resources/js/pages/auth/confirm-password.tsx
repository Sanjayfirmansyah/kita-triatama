import * as React from "react"
import { useForm } from "@inertiajs/react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { AuthLayout } from "@/layouts/auth-layout"

export default function ConfirmPasswordPage() {
  const { data, setData, post, processing, errors } = useForm({
    password: "",
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    post("/user/confirm-password")
  }

  return (
    <AuthLayout
      kicker="Security check"
      title="Konfirmasi Password"
      description="Masukkan password Anda untuk mengakses pengaturan keamanan."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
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

        <Button type="submit" className="w-full" disabled={processing}>
          {processing ? "Memeriksa..." : "Konfirmasi"}
        </Button>
      </form>
    </AuthLayout>
  )
}
