import * as React from "react"
import { Link, useForm, usePage } from "@inertiajs/react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { AuthLayout } from "@/layouts/auth-layout"
import type { SharedProps } from "@/types"

export default function ForgotPasswordPage() {
  const { flash } = usePage<SharedProps>().props
  const { data, setData, post, processing, errors } = useForm({
    email: "",
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    post("/forgot-password")
  }

  return (
    <AuthLayout
      kicker="Account recovery"
      title="Reset Password"
      description="Masukkan email akun Anda untuk menerima tautan reset password."
    >
      {flash.status && (
        <div className="mb-4 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
          {flash.status}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            value={data.email}
            onChange={(e) => setData("email", e.target.value)}
            placeholder="nama@triatama.id"
            autoFocus
          />
          {errors.email && (
            <p className="text-xs text-destructive">{errors.email}</p>
          )}
        </div>

        <Button type="submit" className="w-full" disabled={processing}>
          {processing ? "Mengirim..." : "Kirim Tautan Reset"}
        </Button>

        <div className="text-center">
          <Link
            href="/login"
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            Kembali ke halaman login
          </Link>
        </div>
      </form>
    </AuthLayout>
  )
}
