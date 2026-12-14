import "../css/app.css"

import { createInertiaApp } from "@inertiajs/react"
import { createRoot } from "react-dom/client"

import { WorkspaceTabsProvider } from "@/components/layout/workspace-tabs-provider"
import { ThemeProvider } from "@/components/ui/theme-provider"
import { ToastProvider } from "@/components/ui/toast-provider"

const appName = import.meta.env.VITE_APP_NAME || "Triatama ERP"

createInertiaApp({
  title: (title) => (title ? `${title} - ${appName}` : appName),
  resolve: (name) => {
    const pages = import.meta.glob("./pages/**/*.tsx", { eager: true }) as Record<
      string,
      { default: React.ComponentType }
    >
    const page = pages[`./pages/${name}.tsx`]
    if (!page) {
      throw new Error(`Inertia page not found: ./pages/${name}.tsx`)
    }
    return page
  },
  setup({ el, App, props }) {
    createRoot(el).render(
      <ThemeProvider>
        <ToastProvider>
          <WorkspaceTabsProvider>
            <App {...props} />
          </WorkspaceTabsProvider>
        </ToastProvider>
      </ThemeProvider>
    )
  },
  progress: {
    delay: 0,
    color: "#159c9b",
    includeCSS: true,
    showSpinner: false,
  },
})
