import { useMemo, useState, type ReactNode } from "react"
import { Download, FolderOpen, Save, Trash2 } from "lucide-react"
import { BoardImage } from "@/components/board/BoardImage"
import { Bench, Figures, Panel } from "@/components/page/Panel"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { useWidePalette } from "@/hooks/useWidePalette"
import { buildBoardPicture, payloadWith, scaleText, type BoardPicture } from "@/lib/board-picture"
import type { GuitarTemplate, ModelPayload } from "@/types"

/** The most height a card gives its picture */
const PICTURE_HEIGHT = 64

interface Entry {
  template: GuitarTemplate
  /** Null if its values don't make a fretboard, or before the settings are known */
  board: BoardPicture | null
}

/** Shortest scale first, so the instruments run from small to large. */
const byScale = (a: Entry, b: Entry) =>
  (a.board?.report.scaleLengthBass ?? Infinity) - (b.board?.report.scaleLengthBass ?? Infinity) ||
  (a.board?.report.stringCount ?? 0) - (b.board?.report.stringCount ?? 0)

/** The strip across the top of a card. */
function Picture({ board, span }: { board: BoardPicture | null; span?: number }) {
  return (
    <div className="flex items-center bg-muted px-3 dark:bg-muted/70" style={{ height: PICTURE_HEIGHT + 12 }}>
      {board
        ? <BoardImage board={board} span={span} maxHeight={PICTURE_HEIGHT} className="w-full" />
        : <p className="w-full text-center text-xs text-muted-foreground">No picture for these values</p>}
    </div>
  )
}

function Facts({ board }: { board: BoardPicture | null }) {
  return (
    <p className="flex min-w-0 flex-wrap gap-x-2 text-xs wide:gap-x-3 text-muted-foreground tabular-nums">
      {board && [scaleText(board), `${board.report.fretCount} frets`, `${board.report.stringCount} strings`].map((fact) => (
        <span key={fact} className="whitespace-nowrap">{fact}</span>
      ))}
    </p>
  )
}

function Card({ entry: { template, board }, span, isLoading, onLoad, onDelete }: {
  entry: Entry
  span: number
  isLoading: boolean
  onLoad: (template: GuitarTemplate) => void
  onDelete?: (template: GuitarTemplate) => void
}) {
  const [confirming, setConfirming] = useState(false)

  return (
    <li className="group flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card transition-colors focus-within:border-primary hover:border-primary">
      <Picture board={board} span={span} />
      <div className="flex flex-1 flex-col gap-0.5 px-3 pb-2.5 pt-2.5 wide:px-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="truncate text-sm font-semibold leading-snug wide:text-[15px]" title={[template.name, template.description, template.createdAt].filter(Boolean).join("\n")}>{template.name}</h3>
          {onDelete && !confirming && (
            <Button size="sm" variant="ghost" className="-mr-1.5 h-6 w-6 shrink-0 p-0 text-muted-foreground hover:text-destructive" title="Delete template" onClick={() => setConfirming(true)}>
              <Trash2 className="!size-3.5" />
            </Button>
          )}
        </div>
        {onDelete && template.description && (
          <p className="truncate text-xs text-muted-foreground" title={template.description}>{template.description}</p>
        )}
        <div className="mt-auto flex min-h-8 items-center justify-between gap-2">
          {confirming ? (
            <>
              <span className="text-sm">Delete this template?</span>
              <span className="flex gap-1">
                <Button size="sm" variant="destructive" className="h-7 px-2.5" onClick={() => { onDelete?.(template); setConfirming(false) }}>Delete</Button>
                <Button size="sm" variant="ghost" className="h-7 px-2.5" onClick={() => setConfirming(false)}>Keep</Button>
              </span>
            </>
          ) : (
            <>
              <Facts board={board} />
              <Button
                size="sm"
                variant="secondary"
                className="h-7 shrink-0 gap-1 px-2 wide:gap-1.5 wide:px-2.5 group-hover:bg-primary group-hover:text-primary-foreground"
                aria-label={`Load ${template.name}`}
                onClick={() => onLoad(template)}
              >
                <Download className="!size-3.5" />
                {isLoading ? "Loading" : "Load"}
              </Button>
            </>
          )}
        </div>
      </div>
    </li>
  )
}

function Shelf({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section>
      <div className="mb-2 flex items-baseline justify-between gap-4 wide:mb-3">
        <h2 className="text-sm font-bold font-heading wide:text-base">{title}</h2>
        {note && <p className="text-xs text-muted-foreground">{note}</p>}
      </div>
      <ul className="grid gap-3 medium:grid-cols-2 wide:gap-3.5 wide:[grid-template-columns:repeat(auto-fill,minmax(330px,1fr))]">{children}</ul>
    </section>
  )
}

/** The templates, pictured to the same scale, and the open design to save as one. */
export function TemplateGallery({ current, presets, userTemplates, loadingId, canSave, saveForm, onStartSaving, onLoad, onDelete, onOpenFolder }: {
  /** The payload plus the values not applied yet, which is what gets saved */
  current: ModelPayload | null
  presets: GuitarTemplate[]
  userTemplates: GuitarTemplate[]
  loadingId: string | null
  canSave: boolean
  /** The name and description to fill in, once saving has started */
  saveForm: ReactNode
  onStartSaving: () => void
  onLoad: (template: GuitarTemplate) => void
  onDelete: (template: GuitarTemplate) => void
  onOpenFolder: () => void
}) {
  const isWide = useWidePalette()
  const [presetEntries, userEntries] = useMemo(() => [presets, userTemplates].map((templates) =>
    templates
      .map((template): Entry => ({
        template,
        // From the current design, whose options stay as they are when one is loaded
        board: current && buildBoardPicture(payloadWith(current, template.parameters)),
      }))
      .sort(byScale)
  ), [current, presets, userTemplates])
  const design = useMemo(() => current && buildBoardPicture(current), [current])
  const span = Math.max(1, ...[...presetEntries, ...userEntries].map(({ board }) => board?.shape.length ?? 0))

  const card = (entry: Entry) => (
    <Card
      key={`${entry.template.readonly}-${entry.template.id}`}
      entry={entry}
      span={span}
      isLoading={entry.template.id === loadingId}
      onLoad={onLoad}
      onDelete={entry.template.readonly ? undefined : onDelete}
    />
  )

  const shelves = (
    <>
      {userEntries.length > 0 && <Shelf title="My templates">{userEntries.map(card)}</Shelf>}
      <Shelf title="Built-in presets" note="All drawn to the same scale">{presetEntries.map(card)}</Shelf>
      {presets.length === 0 && <p className="text-sm text-muted-foreground">No presets found.</p>}
    </>
  )

  const saveButton = (
    <Button size={isWide ? "default" : "sm"} className="shrink-0 wide:w-full" disabled={!canSave} onClick={onStartSaving}>
      <Save />
      Save as template
    </Button>
  )
  const saveNote = !canSave && (
    <p className="text-xs text-muted-foreground">Open a design in Fusion to enable saving current parameters.</p>
  )

  const files = (
    <Panel title="Template files">
      <p className="text-xs leading-relaxed text-muted-foreground wide:text-sm">
        Each template is a JSON file. To write one by hand, copy <code className="rounded bg-muted px-1 text-xs">defaults.json</code> and edit it.
      </p>
      <Button variant="outline" size="sm" className="mt-3 w-full" onClick={onOpenFolder}>
        <FolderOpen />
        Open templates folder
      </Button>
      <p className="mt-3 text-xs text-muted-foreground">Importing from CSV is coming soon.</p>
    </Panel>
  )

  if (!isWide) {
    return (
      <ScrollArea className="flex-1 [&>[data-radix-scroll-area-viewport]>div]:!block">
        <div className="space-y-5 p-4">
          <section className="overflow-hidden rounded-xl border border-border bg-card">
            {current && (
              <div className="bg-muted px-3 py-2.5 dark:bg-muted/70">
                {design
                  ? <BoardImage board={design} maxHeight={110} />
                  : <p className="text-center text-xs text-muted-foreground">These values don't make a fretboard, so it can't be drawn.</p>}
              </div>
            )}
            <div className="space-y-2.5 px-3 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-sm font-bold font-heading">This design</h2>
                  <Facts board={design} />
                </div>
                {!saveForm && saveButton}
              </div>
              {saveForm || saveNote}
            </div>
          </section>
          {shelves}
          {files}
        </div>
      </ScrollArea>
    )
  }

  return (
    <div className="flex min-h-0 flex-1">
      <ScrollArea className="min-w-0 flex-1 [&>[data-radix-scroll-area-viewport]>div]:!block">
        <div className="space-y-6 px-6 py-5">{shelves}</div>
      </ScrollArea>

      <aside className="w-72 shrink-0 space-y-4 overflow-y-auto border-l border-border bg-card/30 p-5 fullwidth:w-[380px]">
        <Panel title="This design">
          {design ? (
            <>
              <Bench className="px-3 py-4"><BoardImage board={design} maxHeight={110} /></Bench>
              <Figures
                className="my-4 !gap-x-6"
                items={[
                  { label: "Scale", value: scaleText(design) },
                  { label: "Frets", value: String(design.report.fretCount) },
                  { label: "Strings", value: String(design.report.stringCount) },
                ]}
              />
            </>
          ) : current && (
            <p className="mb-4 text-sm text-muted-foreground">These values don't make a fretboard, so it can't be drawn.</p>
          )}
          {saveForm || <div className="space-y-2">{saveButton}{saveNote}</div>}
        </Panel>
        {files}
      </aside>
    </div>
  )
}
