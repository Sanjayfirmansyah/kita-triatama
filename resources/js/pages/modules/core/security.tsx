import * as React from "react"
import { router, useForm } from "@inertiajs/react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { AppLayout } from "@/layouts/app-layout"

interface SecurityProps {
  twoFactor: {
    enabled: boolean
    confirmed: boolean
    qrCodeSvg: string | null
    recoveryCodes: string[]
  }
}

export default function SecurityPage({ twoFactor }: SecurityProps) {
  const [busy, setBusy] = React.useState(false)
  const confirmForm = useForm({ code: "" })

  const enableTwoFactor = () => {
    setBusy(true)
    router.post(
      "/user/two-factor-authentication",
      {},
      {
        preserveScroll: true,
        onFinish: () => setBusy(false),
      }
    )
  }

  const disableTwoFactor = () => {
    setBusy(true)
    router.delete("/user/two-factor-authentication", {
      preserveScroll: true,
      onFinish: () => setBusy(false),
    })
  }

  const confirmTwoFactor = (e: React.FormEvent) => {
    e.preventDefault()
    confirmForm.post("/user/confirmed-two-factor-authentication", {
      preserveScroll: true,
      onSuccess: () => confirmForm.reset(),
    })
  }

  return (
    <AppLayout title="Keamanan & 2FA">
      <div className="max-w-2xl space-y-6">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle>Two-Factor Authentication (Fortify 2FA)</CardTitle>
                <CardDescription>
                  Lindungi akun ERP dengan kode TOTP dari Google Authenticator
                  atau Authy.
                </CardDescription>
              </div>
              <Badge variant={twoFactor.confirmed ? "default" : "secondary"}>
                {twoFactor.confirmed
                  ? "Aktif"
                  : twoFactor.enabled
                    ? "Menunggu Konfirmasi"
                    : "Nonaktif"}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {!twoFactor.enabled ? (
              <Button onClick={enableTwoFactor} disabled={busy}>
                {busy ? "Memproses..." : "Aktifkan 2FA"}
              </Button>
            ) : (
              <div className="space-y-4">
                {!twoFactor.confirmed && twoFactor.qrCodeSvg && (
                  <div className="space-y-3 rounded-lg border p-4">
                    <p className="text-sm text-muted-foreground">
                      Scan QR code ini dengan aplikasi authenticator, lalu
                      masukkan 6 digit kode untuk konfirmasi:
                    </p>
                    <div
                      className="inline-block rounded-md bg-white p-3"
                      dangerouslySetInnerHTML={{ __html: twoFactor.qrCodeSvg }}
                    />
                    <form
                      onSubmit={confirmTwoFactor}
                      className="flex max-w-xs items-end gap-2"
                    >
                      <div className="flex-1 space-y-1">
                        <Label htmlFor="otp-code">Kode 6 Digit</Label>
                        <Input
                          id="otp-code"
                          inputMode="numeric"
                          value={confirmForm.data.code}
                          onChange={(e) =>
                            confirmForm.setData("code", e.target.value)
                          }
                          placeholder="000000"
                        />
                      </div>
                      <Button type="submit" disabled={confirmForm.processing}>
                        Konfirmasi
                      </Button>
                    </form>
                    {confirmForm.errors.code && (
                      <p className="text-xs text-destructive">
                        {confirmForm.errors.code}
                      </p>
                    )}
                  </div>
                )}

                {twoFactor.recoveryCodes.length > 0 && (
                  <div className="space-y-2 rounded-lg border p-4">
                    <p className="text-sm font-medium">
                      Kode Pemulihan Darurat
                    </p>
                    <div className="grid grid-cols-2 gap-1.5 font-mono text-xs">
                      {twoFactor.recoveryCodes.map((code) => (
                        <div key={code} className="rounded bg-muted px-2 py-1">
                          {code}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <Button
                  variant="destructive"
                  onClick={disableTwoFactor}
                  disabled={busy}
                >
                  Nonaktifkan 2FA
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  )
}
