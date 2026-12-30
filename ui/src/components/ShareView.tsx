import { useMemo, type ReactNode } from "react"
import { AlertCircle, Check, Copy, Share2, Upload } from "lucide-react"
import { BoardImage } from "@/components/board/BoardImage"
import { Bench, Panel } from "@/components/page/Panel"
import { Button } from "@/components/ui/button"
import { buildBoardPicture, payloadWith, scaleText, type BoardPicture } from "@/lib/board-picture"
import type { SharedDesign } from "@/lib/share-string"
import type { ModelPayload } from "@/types"

const TEXT_BOX = "min-h-24 w-full flex-1 resize-none rounded-lg border border-input bg-muted/60 px-3 py-2 text-xs leading-relaxed focus:outline-none focus:ring-1 focus:ring-ring wide:min-h-28 wide:px-4 wide:py-3"

const STEPS = [
  { title: "Export", text: "Your settings, including changes you haven't applied yet, become one line of text." },
  { title: "Send", text: "Paste it into an email, a chat or a forum post. It is encoded, not encrypted, so anyone who has it can read the settings." },
  { title: "Import", text: "The other person pastes it here, and the settings load on the Parameters page to check and apply." },
]

function DesignPicture({ board, empty }: { board: BoardPicture | null; empty: ReactNode }) {
  return (
    <Bench className="flex h-32 shrink-0 flex-col justify-center gap-2 px-3 wide:h-44 wide:gap-3 wide:px-5">
      {board ? (
        <>
          <BoardImage board={board} maxHeight={110} />
          <p className="text-center text-xs tabular-nums wide:text-sm">
            {[scaleText(board), `${board.report.fretCount} frets`, `${board.report.stringCount} strings`].join("  ·  ")}
          </p>
        </>
      ) : (
        <p className="text-center text-xs text-muted-foreground wide:text-sm">{empty}</p>
      )}
    </Bench>
  )
}

/** The design going out and the one coming in, both pictured. */
export function ShareView({
  current, canExport, shareString, copied, onExport, onCopy,
  importString, imported, importError, onImportStringChange, onImport,
}: {
  current: ModelPayload | null
  canExport: boolean
  shareString: string
  copied: boolean
  onExport: () => void
  onCopy: () => void
  importString: string
  /** What the pasted text holds, or null if it isn't a share string */
  imported: SharedDesign | null
  importError: string
  onImportStringChange: (text: string) => void
  onImport: () => void
}) {
  const own = useMemo(() => (canExport && current ? buildBoardPicture(current) : null), [canExport, current])
  const incoming = useMemo(
    () => (current && imported ? buildBoardPicture(payloadWith(current, imported.parameters)) : null),
    [current, imported],
  )
  const panel = "flex flex-col wide:min-h-[430px]"

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 wide:px-6 wide:py-5">
      <div className="grid shrink-0 gap-3 wide:flex-1 wide:grid-cols-2 wide:gap-4">
        <Panel title="Export your design" className={panel}>
          <div className="flex flex-1 flex-col gap-3">
            <DesignPicture
              board={own}
              empty={canExport ? "These values don't make a fretboard, so it can't be drawn." : "Load a template or create a design to export it."}
            />
            <textarea
              value={shareString}
              readOnly
              aria-label="Share string"
              onFocus={(event) => event.target.select()}
              className={TEXT_BOX}
              placeholder="Your share string will appear here..."
            />
            <div className="flex flex-wrap gap-2">
              <Button onClick={onExport} disabled={!canExport} variant={shareString ? "outline" : "default"} className="flex-1">
                <Share2 />
                Generate share string
              </Button>
              <Button onClick={onCopy} disabled={!shareString} variant={shareString ? "default" : "outline"} className="flex-1">
                {copied ? <Check /> : <Copy />}
                {copied ? "Copied" : "Copy to clipboard"}
              </Button>
            </div>
          </div>
        </Panel>

        <Panel title="Import a design" className={panel}>
          <div className="flex flex-1 flex-col gap-3">
            <DesignPicture
              board={incoming}
              empty={
                imported ? "This design can't be drawn, but its settings can still be imported."
                  : importString.trim() ? "That isn't a complete share string."
                    : "Paste a share string to see the design before you import it."
              }
            />
            <textarea
              value={importString}
              aria-label="Share string to import"
              onChange={(event) => onImportStringChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== "Enter") return
                event.preventDefault()
                onImport()
              }}
              className={TEXT_BOX}
              placeholder="Paste share string here..."
            />
            {importError && (
              <p role="alert" className="flex items-center gap-2 text-sm text-destructive"><AlertCircle size={16} />{importError}</p>
            )}
            <div className="flex gap-2">
              <Button onClick={() => onImportStringChange("")} disabled={!importString} variant="outline" className="px-6">Clear</Button>
              <Button onClick={onImport} disabled={!imported} className="flex-1">
                <Upload />
                Import parameters
              </Button>
            </div>
          </div>
        </Panel>
      </div>

      <ol className="grid shrink-0 gap-4 px-1 py-2 wide:grid-cols-3 wide:gap-8">
        {STEPS.map(({ title, text }, i) => (
          <li key={title} className="flex gap-3.5">
            <span aria-hidden className="text-2xl font-bold font-heading leading-none text-primary">{i + 1}</span>
            <div>
              <h2 className="text-sm font-semibold">{title}</h2>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{text}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}
