import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { AppLayout } from "@/layouts/app-layout"

export default function ModulePlaceholderPage({
  moduleKey,
  moduleName,
}: {
  moduleKey: string
  moduleName: string
}) {
  return (
    <AppLayout title={moduleName}>
      <Card className="max-w-xl">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle>{moduleName}</CardTitle>
            <Badge variant="secondary">Kerangka Siap</Badge>
          </div>
          <CardDescription>
            Folder modul berada di{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">
              app/Modules/{moduleKey.charAt(0).toUpperCase() + moduleKey.slice(1)}
            </code>
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Struktur Controller, Actions, Services, Models, Contracts, Policies,
          dan Routes sudah tersedia dan siap diisi fitur migrasi dari{" "}
          <code className="rounded bg-muted px-1 py-0.5 text-xs">w131</code>.
        </CardContent>
      </Card>
    </AppLayout>
  )
}
