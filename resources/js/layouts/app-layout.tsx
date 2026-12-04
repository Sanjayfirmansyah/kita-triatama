import * as React from "react"
import { Head, usePage } from "@inertiajs/react"

import { AppHeader } from "@/components/layout/app-header"
import { AppSidebar } from "@/components/layout/app-sidebar"
import { WorkspaceTabsBar } from "@/components/layout/workspace-tabs-bar"
import { useWorkspaceTabs } from "@/components/layout/workspace-tabs-provider"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import type { SharedProps } from "@/types"

interface AppLayoutProps {
  title: string
  children: React.ReactNode
}

export function AppLayout({ title, children }: AppLayoutProps) {
  const { props, url } = usePage<SharedProps>()
  const { flash } = props
  const { registerTab } = useWorkspaceTabs()

  React.useEffect(() => {
    registerTab(url, title)
  }, [url, title, registerTab])

  return (
    <>
      <Head title={title} />
      <SidebarProvider className="h-svh overflow-hidden">
        <AppSidebar />
        <SidebarInset className="overflow-hidden">
          <AppHeader title={title} />
          <WorkspaceTabsBar />
          <main className="min-h-0 flex-1 overflow-y-auto p-4 md:p-6">
            {flash.success && (
              <div className="mb-4 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-700 dark:text-emerald-300">
                {flash.success}
              </div>
            )}
            {flash.error && (
              <div className="mb-4 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-2.5 text-sm text-destructive">
                {flash.error}
              </div>
            )}
            {children}
          </main>
        </SidebarInset>
      </SidebarProvider>
    </>
  )
}
