import * as React from "react"
import { Head, router, usePage } from "@inertiajs/react"

import { AppHeader } from "@/components/layout/app-header"
import { AppSidebar } from "@/components/layout/app-sidebar"
import {
  detectSkeletonVariant,
  PageSkeleton,
  type PageSkeletonVariant,
  TopLoadingBar,
} from "@/components/layout/page-skeleton"
import { WorkspaceTabsBar } from "@/components/layout/workspace-tabs-bar"
import { useWorkspaceTabs } from "@/components/layout/workspace-tabs-provider"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { useToast } from "@/components/ui/toast-provider"
import type { SharedProps } from "@/types"

interface AppLayoutProps {
  title: string
  children: React.ReactNode
}

export function AppLayout({ title, children }: AppLayoutProps) {
  const { props, url } = usePage<SharedProps>()
  const { flash } = props
  const { registerTab } = useWorkspaceTabs()
  const { notify } = useToast()

  const [isTopLoading, setIsTopLoading] = React.useState(false)
  const [isPageSkeleton, setIsPageSkeleton] = React.useState(false)
  const [skeletonVariant, setSkeletonVariant] =
    React.useState<PageSkeletonVariant>("table")

  const lastFlashRef = React.useRef<object | null>(null)

  React.useEffect(() => {
    registerTab(url, title)
  }, [url, title, registerTab])

  React.useEffect(() => {
    if (!flash || flash === lastFlashRef.current) return
    lastFlashRef.current = flash

    if (flash.success) {
      notify("success", flash.success)
    }
    if (flash.error) {
      notify("error", flash.error)
    }
    if (flash.warning) {
      notify("warning", flash.warning)
    }
    if (flash.info) {
      notify("info", flash.info)
    }
    if (flash.status && !flash.success) {
      notify("info", flash.status)
    }
  }, [flash, notify])

  React.useEffect(() => {
    const offStart = router.on("start", (event) => {
      const visit = event.detail.visit
      if (visit.prefetch) return

      const method = (visit.method || "get").toLowerCase()
      setIsTopLoading(true)

      if (method === "get") {
        const targetPath = visit.url.pathname
        const currentPath = window.location.pathname
        if (targetPath !== currentPath) {
          setSkeletonVariant(detectSkeletonVariant(targetPath))
          setIsPageSkeleton(true)
        }
      }
    })

    const stopLoading = () => {
      setIsTopLoading(false)
      setIsPageSkeleton(false)
    }

    const offFinish = router.on("finish", stopLoading)
    const offInvalid = router.on("invalid", stopLoading)
    const offError = router.on("error", stopLoading)

    return () => {
      offStart()
      offFinish()
      offInvalid()
      offError()
    }
  }, [])

  return (
    <>
      <Head title={title} />
      <SidebarProvider className="h-svh overflow-hidden">
        <AppSidebar />
        <SidebarInset className="overflow-hidden">
          <AppHeader title={title} />
          <WorkspaceTabsBar />
          {isTopLoading && <TopLoadingBar />}
          <main className="min-h-0 flex-1 overflow-y-auto p-4 md:p-6">
            {isPageSkeleton ? <PageSkeleton variant={skeletonVariant} /> : children}
          </main>
        </SidebarInset>
      </SidebarProvider>
    </>
  )
}
