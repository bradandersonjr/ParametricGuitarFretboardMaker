import { useState, useEffect, useCallback } from "react"
import { PageHeader } from "@/components/page/PageHeader"
import { TemplateGallery } from "@/components/TemplateGallery"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { sendToPython } from "@/lib/fusion-bridge"
import type { GuitarTemplate, TemplateListPayload, ModelPayload } from "@/types"

interface TemplatesPageProps {
  payload: ModelPayload | null
  /** The payload plus the values not applied yet, which is what gets saved */
  current: ModelPayload | null
  templateList: TemplateListPayload | null
  onTemplateLoaded: () => void
}

export function TemplatesPage({ payload, current, templateList, onTemplateLoaded }: TemplatesPageProps) {
  const presets = templateList?.presets ?? []
  const userTemplates = templateList?.userTemplates ?? []
  const [saving, setSaving] = useState(false)
  const [saveName, setSaveName] = useState("")
  const [saveDesc, setSaveDesc] = useState("")
  const [confirmingReplace, setConfirmingReplace] = useState(false)
  const [loadedId, setLoadedId] = useState<string | null>(null)
  const [waitingForLoad, setWaitingForLoad] = useState(false)
  const [payloadAtLoadTime, setPayloadAtLoadTime] = useState<ModelPayload | null>(null)

  // Request template list on mount
  useEffect(() => {
    sendToPython("GET_TEMPLATES")
  }, [])

  // Navigate to Parameters once the payload changes after a load request
  // We compare by reference — Python sends a new object, so payload !== payloadAtLoadTime
  useEffect(() => {
    if (waitingForLoad && payload && payload !== payloadAtLoadTime) {
      setWaitingForLoad(false)
      setPayloadAtLoadTime(null)
      onTemplateLoaded()
    }
  }, [payload, waitingForLoad, payloadAtLoadTime, onTemplateLoaded])

  const handleLoad = useCallback(
    (template: GuitarTemplate) => {
      setLoadedId(template.id)
      setPayloadAtLoadTime(payload)
      setWaitingForLoad(true)
      sendToPython("LOAD_TEMPLATE", { id: template.id, readonly: template.readonly })
    },
    [payload]
  )

  const handleDelete = useCallback((template: GuitarTemplate) => {
    sendToPython("DELETE_TEMPLATE", { id: template.id })
  }, [])

  // defaults.json is a read-only reference, so there is no replacing it
  const sameName = userTemplates.find(
    (t) => t.id !== "defaults" && t.name.trim().toLowerCase() === saveName.trim().toLowerCase()
  )

  const closeSaveForm = () => {
    setSaving(false)
    setSaveName("")
    setSaveDesc("")
    setConfirmingReplace(false)
  }

  const handleSave = (replace = false) => {
    if (!saveName.trim()) return
    if (sameName && !replace) {
      setConfirmingReplace(true)
      return
    }

    const parameters: Record<string, string> = {}
    if (current) {
      for (const group of current.groups) {
        for (const param of group.parameters) {
          if (param.expression !== undefined && param.expression !== null) {
            parameters[param.name] = String(param.expression)
          }
        }
      }
    }

    sendToPython("SAVE_TEMPLATE", {
      name: saveName.trim(),
      description: saveDesc.trim(),
      schemaVersion: payload?.schemaVersion ?? "0.3.1",
      stringType: current?.stringType,
      parameters,
      replaceId: sameName?.id,
    })
    closeSaveForm()
  }

  const hasPayload = payload && payload.groups.length > 0

  const saveForm = saving && (
    <div className="space-y-2">
      <Input
        placeholder="Template name (required)"
        value={saveName}
        onChange={(e) => { setSaveName(e.target.value); setConfirmingReplace(false) }}
        className="h-8 text-xs wide:h-9 wide:text-sm"
        autoFocus
        onKeyDown={(e) => {
          if (e.key === "Enter") handleSave()
          if (e.key === "Escape") closeSaveForm()
        }}
      />
      <Input
        placeholder="Description (optional)"
        value={saveDesc}
        onChange={(e) => setSaveDesc(e.target.value)}
        className="h-8 text-xs wide:h-9 wide:text-sm"
        onKeyDown={(e) => {
          if (e.key === "Enter") handleSave()
          if (e.key === "Escape") closeSaveForm()
        }}
      />
      {confirmingReplace && sameName && (
        <p role="alert" className="text-xs text-foreground">
          You already have a template called "{sameName.name}". Replace it, or type a different name.
        </p>
      )}
      <div className="flex gap-2">
        {confirmingReplace && sameName ? (
          <Button
            size="sm"
            variant="destructive"
            className="h-7 text-xs px-3 wide:h-8 wide:text-sm"
            onClick={() => handleSave(true)}
          >
            Replace
          </Button>
        ) : (
          <Button
            size="sm"
            className="h-7 text-xs px-3 wide:h-8 wide:text-sm"
            disabled={!saveName.trim()}
            onClick={() => handleSave()}
          >
            Save
          </Button>
        )}
        <Button
          size="sm"
          variant="ghost"
          className="h-7 text-xs px-3 wide:h-8 wide:text-sm"
          onClick={closeSaveForm}
        >
          Cancel
        </Button>
      </div>
      {!hasPayload && (
        <p className="text-xs text-muted-foreground">
          Load parameters from Fusion first to save them.
        </p>
      )}
    </div>
  )

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <PageHeader title="Templates" description="Load a preset or save your current parameters as a template." hasDrawings />

      <TemplateGallery
        current={current}
        presets={presets}
        userTemplates={userTemplates}
        loadingId={waitingForLoad ? loadedId : null}
        canSave={Boolean(hasPayload)}
        saveForm={saveForm}
        onStartSaving={() => setSaving(true)}
        onLoad={handleLoad}
        onDelete={handleDelete}
        onOpenFolder={() => sendToPython("OPEN_TEMPLATES_FOLDER")}
      />
    </div>
  )
}
