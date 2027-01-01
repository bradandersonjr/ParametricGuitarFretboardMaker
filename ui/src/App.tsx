import { useState, useCallback, useEffect, useMemo } from "react"
import { SidebarProvider, SidebarInset, SidebarTrigger } from "@/components/ui/sidebar"
import { AppSidebar } from "@/components/AppSidebar"
import { AnnouncementBar } from "@/components/AnnouncementBar"
import { PaletteSizeControl } from "@/components/PaletteSizeControl"
import { VersionHeader } from "@/components/VersionHeader"
import { UnitIndicator } from "@/components/UnitIndicator"
import { BetaDisclaimer } from "@/components/BetaDisclaimer"
import { ErrorBoundary } from "@/components/ErrorBoundary"
import { WorkStatus } from "@/components/WorkStatus"
import { useModelPayload } from "@/hooks/useModelPayload"
import { onPythonMessage } from "@/lib/fusion-bridge"
import { boardFromChoices, boardFromDesign, neededChoices, NO_CHOICES, type OptionChoices } from "@/lib/fretboard-options"
import { readStringType, type StringType } from "@/lib/string-type"
import { withUnappliedValues } from "@/lib/unapplied-values"
import { useVersionCheck } from "@/hooks/useVersionCheck"
import { useFusionTheme } from "@/hooks/useFusionTheme"
import { DrawingStyleContext, type DrawingStyle } from "@/hooks/useDrawingStyle"
import { usePreferences } from "@/hooks/usePreferences"
import { useRoomForSidebar } from "@/hooks/useWidePalette"
import { ParametersPage } from "@/pages/ParametersPage"
import { ReportsPage } from "@/pages/ReportsPage"
import { ChangelogPage } from "@/pages/ChangelogPage"
import { SharePage } from "@/pages/SharePage"
import { HelpPage } from "@/pages/HelpPage"
import { CommunityPage } from "@/pages/CommunityPage"
import { SupportPage } from "@/pages/SupportPage"
import { AboutPage } from "@/pages/AboutPage"
import { TemplatesPage } from "@/pages/TemplatesPage"
import type { PageId } from "@/types"

declare const __APP_VERSION__: string
const APP_VERSION = __APP_VERSION__
const BETA_DISCLAIMER_SESSION_KEY = "pgfm_beta_disclaimer_dismissed_session"

function App() {
  const [activePage, setActivePage] = useState<PageId>("parameters")
  const [importSuccess, setImportSuccess] = useState(false)
  const [dismissedThisSession, setDismissedThisSession] = useState(false)
  const { payload, connected, templateList, optionStates } = useModelPayload()
  const [unappliedValues, setUnappliedValues] = useState<Record<string, string>>({})
  const values = useMemo(() => payload && withUnappliedValues(payload, unappliedValues), [payload, unappliedValues])
  const [allChoices, setOptionChoices] = useState<OptionChoices>(NO_CHOICES)
  const optionChoices = useMemo(() => neededChoices(allChoices, values), [allChoices, values])
  // Null while it is the one that came with the payload
  const [pickedStringType, setPickedStringType] = useState<StringType | null>(null)
  const stringType = pickedStringType ?? readStringType(payload?.stringType)
  // A fretboard from before the add-in marked its designs also counts as not
  // imported, but it has its timeline items, and those can be switched now.
  const isChoosingOptions = !payload?.hasFingerprint && !optionStates?.groups.length
  const current = useMemo(() => values && {
    ...values,
    stringType,
    board: isChoosingOptions
      ? boardFromChoices(optionChoices, values)
      : optionStates ? boardFromDesign(optionStates) : undefined,
  }, [values, stringType, isChoosingOptions, optionChoices, optionStates])
  const versionInfo = useVersionCheck(APP_VERSION)
  const [prefs, updatePrefs] = usePreferences()
  const drawings = {
    // The preferences file can be edited by hand
    style: prefs.drawingStyle === "plain" ? "plain" as const : "detailed" as const,
    setStyle: (drawingStyle: DrawingStyle) => updatePrefs({ drawingStyle }),
  }

  // Follow Fusion's UI theme. Python pushes it on ready and on every
  // re-show, since Fusion raises no theme-changed event.
  useFusionTheme()

  // Sync dismissal state from sessionStorage (session-only behavior).
  useEffect(() => {
    const syncFromSession = () => {
      const hiddenForSession = sessionStorage.getItem(BETA_DISCLAIMER_SESSION_KEY) === "1"
      setDismissedThisSession(hiddenForSession)
    }

    syncFromSession()
    return onPythonMessage('PALETTE_RESHOWN', () => {
      syncFromSession()
    })
  }, [])

  // Show disclaimer unless user opted to hide it for this Fusion session.
  const showBetaDisclaimer = !dismissedThisSession

  const handleDisclaimerAccept = useCallback((dontShowAgain: boolean) => {
    if (dontShowAgain) {
      sessionStorage.setItem(BETA_DISCLAIMER_SESSION_KEY, "1")
    } else {
      sessionStorage.removeItem(BETA_DISCLAIMER_SESSION_KEY)
    }
    setDismissedThisSession(true)
  }, [])

  // Studio has room for the names beside the icons. Each size keeps its own. In
  // the compact palette the sidebar is a drawer, which starts closed.
  const sidebarSize = useRoomForSidebar() ? "studio" : "full"
  const [sidebarOpen, setSidebarOpen] = useState({ full: false, studio: true })

  return (
    <ErrorBoundary>
      <DrawingStyleContext value={drawings}>
      <SidebarProvider
        open={sidebarOpen[sidebarSize]}
        onOpenChange={(open) => setSidebarOpen((sizes) => ({ ...sizes, [sidebarSize]: open }))}
      >
        {showBetaDisclaimer && (
          <BetaDisclaimer onAccept={handleDisclaimerAccept} />
        )}
        <div className="flex h-screen w-full bg-background text-foreground">
          <AppSidebar
            activePage={activePage}
            onPageChange={setActivePage}
            connected={connected}
            hasFingerprint={payload?.hasFingerprint ?? false}
          />

          <SidebarInset className="flex flex-col min-w-0">
            {/* Sidebar toggle, announcements, app name, version and palette size */}
            <div className="grid shrink-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 px-2 py-1 max-[560px]:gap-x-2 min-[1300px]:grid-cols-[auto_minmax(0,1fr)_auto]">
              <div className="flex items-center gap-2">
                <SidebarTrigger className="-ml-0.5" />
                <UnitIndicator unit={payload?.documentUnit} />
              </div>
              <div className="flex items-center gap-2 max-[560px]:gap-0 min-w-0 justify-self-end min-[1300px]:col-start-3">
                <span className="font-semibold text-muted-foreground font-heading md:text-sm text-xs truncate max-[400px]:hidden">
                  <span className="max-[900px]:hidden">Parametric Guitar: </span>Fretboard Maker
                </span>
                <VersionHeader version={versionInfo.current} isOutdated={versionInfo.isOutdated} />
                <PaletteSizeControl />
              </div>
              {/* On a line of its own, unless there is room between the two */}
              <div className="col-span-2 min-[1300px]:col-span-1 min-[1300px]:col-start-2 min-[1300px]:row-start-1">
                <AnnouncementBar onOpenChangelog={() => setActivePage("changelog")} />
              </div>
            </div>

            {/* Pages - ParametersPage is always mounted (hidden) to preserve edit state */}
            <div className={activePage === "parameters" ? "flex flex-col flex-1 min-h-0" : "hidden"}>
              <ParametersPage
                payload={payload}
                current={current}
                showImportSuccess={importSuccess}
                onDismissImportSuccess={() => setImportSuccess(false)}
                onUnappliedValuesChange={setUnappliedValues}
                optionStates={optionStates}
                isChoosingOptions={isChoosingOptions}
                optionChoices={optionChoices}
                onOptionChoicesChange={setOptionChoices}
                stringType={stringType}
                onStringTypeChange={setPickedStringType}
              />
            </div>
            {activePage === "templates" && (
              <TemplatesPage payload={payload} current={current} templateList={templateList} onTemplateLoaded={() => setActivePage("parameters")} />
            )}
            {activePage === "reports" && <ReportsPage payload={current} />}
            {activePage === "changelog" && <ChangelogPage />}
            {activePage === "share" && (
              <SharePage
                payload={payload}
                current={current}
                version={APP_VERSION}
                onImportLoaded={() => {
                  setImportSuccess(true)
                  setTimeout(() => setActivePage("parameters"), 50)
                }}
              />
            )}
            {activePage === "help" && <HelpPage />}
            {activePage === "community" && <CommunityPage />}
            {activePage === "support" && <SupportPage payload={current} />}
            {activePage === "about" && <AboutPage version={versionInfo.current} payload={current} />}
          </SidebarInset>
        </div>
        <WorkStatus />
      </SidebarProvider>
      </DrawingStyleContext>
    </ErrorBoundary>
  )
}

export default App
