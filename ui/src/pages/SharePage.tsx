import { useState, useEffect, useMemo } from "react"
import { PageHeader } from "@/components/page/PageHeader"
import { ShareView } from "@/components/ShareView"
import { Button } from "@/components/ui/button"
import { AlertTriangle } from "lucide-react"
import { copyText } from "@/lib/clipboard"
import { sendToPython } from "@/lib/fusion-bridge"
import { decodeShareString, type SharedDesign } from "@/lib/share-string"
import type { ModelPayload } from "@/types"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"

interface SharePageProps {
    payload: ModelPayload | null
    /** The payload plus the values not applied yet, which is what gets shared */
    current: ModelPayload | null
    version: string
    onImportLoaded: () => void
}

export function SharePage({ payload, current, version, onImportLoaded }: SharePageProps) {
    const [shareString, setShareString] = useState("")
    const [importString, setImportString] = useState("")
    const [copied, setCopied] = useState(false)
    const [importError, setImportError] = useState("")
    const [waitingForImport, setWaitingForImport] = useState(false)
    const [showVersionWarning, setShowVersionWarning] = useState(false)
    const [pendingImportData, setPendingImportData] = useState<SharedDesign | null>(null)
    const [payloadAtImportTime, setPayloadAtImportTime] = useState<ModelPayload | null>(null)

    // Navigate to Parameters once the payload changes after an import request
    useEffect(() => {
        if (waitingForImport && payload && payload !== payloadAtImportTime && payload.mode === 'imported') {
            setWaitingForImport(false)
            setPayloadAtImportTime(null)
            onImportLoaded()
        }
    }, [payload, waitingForImport, payloadAtImportTime, onImportLoaded])

    const isInitial = payload?.mode === "initial"

    const imported = useMemo(() => decodeShareString(importString), [importString])

    // Generate share string from current parameters
    const handleExport = () => {
        if (!current) return

        try {
            // Collect all parameter values
            const parameterData: Record<string, string> = {}

            // Add schema parameters
            current.groups.forEach(group => {
                group.parameters.forEach(param => {
                    if (param.expression) {
                        parameterData[param.name] = param.expression
                    }
                })
            })

            // Add extra parameters
            if (current.extraParams) {
                current.extraParams.forEach(param => {
                    if (param.expression) {
                        parameterData[param.name] = param.expression
                    }
                })
            }

            // Create a JSON object with metadata
            const shareData = {
                version: current.schemaVersion,
                templateVersion: current.templateVersion,
                stringType: current.stringType,
                parameters: parameterData,
                timestamp: new Date().toISOString(),
            }

            // Convert to JSON and encode to base64
            const jsonString = JSON.stringify(shareData)
            const encoded = btoa(jsonString)

            // Add prefix to identify this as a PGFM share string
            setShareString(`pgfm_v${version}_${encoded}`)
        } catch (error) {
            console.error("Export error:", error)
            setShareString("")
        }
    }

    // Import parameters from a share string
    const handleImport = () => {
        setImportError("")

        if (!importString.trim()) {
            setImportError("Please paste a share string first")
            return
        }

        if (!imported) {
            setImportError("Invalid share string. Please check and try again.")
            return
        }

        if (imported.version !== version) {
            setPendingImportData(imported)
            setShowVersionWarning(true)
            return
        }

        proceedWithImport(imported)
    }

    // Proceed with import after version check
    const proceedWithImport = ({ parameters, stringType }: SharedDesign) => {
        setPayloadAtImportTime(payload)
        setWaitingForImport(true)
        sendToPython("IMPORT_SHARE", { parameters, stringType })

        setImportString("")
        setShowVersionWarning(false)
        setPendingImportData(null)
    }

    // Handle version warning acceptance
    const handleVersionWarningAccept = () => {
        if (pendingImportData) {
            proceedWithImport(pendingImportData)
        }
    }

    // Handle version warning cancellation
    const handleVersionWarningCancel = () => {
        setShowVersionWarning(false)
        setPendingImportData(null)
    }

    // Copy share string to clipboard
    const handleCopy = () => {
        if (!shareString) return

        if (copyText(shareString)) {
            setCopied(true)
            setTimeout(() => setCopied(false), 2000)
        }
    }

    return (
        <div className="flex flex-col flex-1 min-h-0">
            <PageHeader title="Share Design" description="Export and import fretboard designs as text." hasDrawings />

            <ShareView
                current={current}
                canExport={!isInitial && payload !== null}
                shareString={shareString}
                copied={copied}
                onExport={handleExport}
                onCopy={handleCopy}
                importString={importString}
                imported={imported}
                importError={importError}
                onImportStringChange={(text) => {
                    setImportString(text)
                    setImportError("")
                }}
                onImport={handleImport}
            />

            {/* Version Mismatch Warning Dialog */}
            <Dialog open={showVersionWarning} onOpenChange={setShowVersionWarning}>
                <DialogContent>
                    <DialogHeader>
                        <div className="flex items-center gap-2">
                            <AlertTriangle className="text-yellow-500" size={24} />
                            <DialogTitle>Version Mismatch</DialogTitle>
                        </div>
                        <DialogDescription className="space-y-2 pt-2">
                            <p>
                                This share string was created with version <strong>v{pendingImportData?.version}</strong>,
                                but you're currently using version <strong>v{version}</strong>.
                            </p>
                            <p className="text-yellow-600 dark:text-yellow-500">
                                The import may not work as intended due to version differences.
                                Do you want to proceed anyway?
                            </p>
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="gap-2">
                        <Button variant="outline" onClick={handleVersionWarningCancel}>
                            Cancel
                        </Button>
                        <Button onClick={handleVersionWarningAccept}>
                            Proceed Anyway
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    )
}
