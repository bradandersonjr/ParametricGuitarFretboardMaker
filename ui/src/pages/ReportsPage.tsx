import { useState, useMemo } from "react"
import { ScrollArea } from "@/components/ui/scroll-area"
import { copyText } from "@/lib/clipboard"
import { buildFretboardShape } from "@/lib/fretboard-shape"
import { buildGuitarReport, type GuitarReport } from "@/lib/guitar-math"
import { usePreferences } from "@/hooks/usePreferences"
import type { ModelPayload } from "@/types"
import { Check, ChevronDown, ChevronRight, Copy, Ruler, Music, Guitar, Triangle } from "lucide-react"

// ── Collapsible section ────────────────────────────────────────────

function ReportSection({
  title,
  icon: Icon,
  defaultOpen = true,
  children,
}: {
  title: string
  icon: typeof Ruler
  defaultOpen?: boolean
  children: React.ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)

  return (
    <div className="border border-border rounded-md overflow-hidden">
      <button
        className="w-full flex items-center gap-2 px-3 py-2 bg-muted/40 hover:bg-muted/70 transition-colors text-left"
        onClick={() => setOpen((o) => !o)}
      >
        <span className="text-muted-foreground">
          {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
        </span>
        <Icon size={13} className="text-muted-foreground shrink-0" />
        <span className="text-xs font-semibold font-heading">{title}</span>
      </button>
      {open && <div className="px-3 py-2">{children}</div>}
    </div>
  )
}

// ── Value row ──────────────────────────────────────────────────────

function ValRow({ label, value, unit = "", precision = 4 }: { label: string; value: number | null; unit?: string; precision?: number }) {
  return (
    <div className="flex items-center justify-between py-0.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-xs tabular-nums font-medium">
        {value != null ? `${value.toFixed(precision)} ${unit}` : "—"}
      </span>
    </div>
  )
}

// ── Precision Slider ────────────────────────────────────────────────

function PrecisionSlider({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center gap-3 px-3 py-2 bg-muted/40 rounded-md">
      <label className="text-xs font-medium text-muted-foreground whitespace-nowrap">
        Precision:
      </label>
      <input
        type="range"
        min="3"
        max="9"
        step="1"
        value={value}
        onChange={(e) => onChange(parseInt(e.target.value))}
        className="flex-1 h-1.5 bg-muted rounded-full accent-primary cursor-pointer"
      />
      <span className="text-xs font-medium tabular-nums w-6 text-right">{value}</span>
    </div>
  )
}

// ── Copying the fret table ─────────────────────────────────────────

/** The fret table as tab-separated text, which pastes into spreadsheet cells. */
function fretTableText(report: GuitarReport, unit: string, precision: number): string {
  const columns = report.isMultiScale
    ? ["Distance bass", "Distance treble", "Spacing bass", "Spacing treble"]
    : ["Distance", "Spacing"]
  const rows = report.fretPositions.map((fp) => {
    const values = report.isMultiScale
      ? [fp.distanceBass, fp.distanceTreble, fp.spacingBass, fp.spacingTreble]
      : [fp.distanceBass, fp.spacingBass]
    return [fp.fret, ...values.map((value) => value.toFixed(precision))]
  })
  return [["Fret", ...columns.map((column) => `${column} (${unit})`)], ...rows]
    .map((row) => row.join("\t"))
    .join("\n")
}

function CopyFretTable({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)

  return (
    <button
      onClick={() => {
        if (!copyText(text)) return
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      }}
      className="ml-auto mb-1 flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-muted transition-colors text-muted-foreground hover:text-foreground text-[11px] font-medium"
    >
      {copied ? <Check size={11} /> : <Copy size={11} />}
      {copied ? "Copied" : "Copy table"}
    </button>
  )
}

// ── Reports page ───────────────────────────────────────────────────

export function ReportsPage({ payload }: { payload: ModelPayload | null }) {
  const [prefs, updatePrefs] = usePreferences()
  const precision = prefs.reportsPrecision
  const report = useMemo(() => (payload ? buildGuitarReport(payload) : null), [payload])
  const heelEndTreble = useMemo(() => (payload && buildFretboardShape(payload)?.heelEndTreble) ?? null, [payload])
  const documentUnit = payload?.documentUnit ?? "in"

  const setPrecision = (value: number) => {
    updatePrefs({ reportsPrecision: value })
  }

  if (!report) {
    return (
      <div className="flex flex-col flex-1 items-center justify-center px-4">
        <p className="text-sm text-muted-foreground">Loading report data...</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <header className="px-4 py-3 border-b border-border shrink-0">
        <h1 className="text-sm font-bold tracking-tight font-heading">Reports</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Computed from the values on the Parameters page, including changes you haven't applied yet.
        </p>
        <div className="mt-3">
          <PrecisionSlider value={precision} onChange={setPrecision} />
        </div>
      </header>

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-3">

          {/* Scale Length & Multi-Scale */}
          <ReportSection title="Scale Length" icon={Ruler}>
            <div className="space-y-1">
              <ValRow label="Bass side" value={report.scaleLengthBass} unit={documentUnit} precision={precision} />
              <ValRow label="Treble side" value={report.scaleLengthTreble} unit={documentUnit} precision={precision} />
              {report.isMultiScale && (
                <>
                  <div className="border-t border-border/50 my-1.5" />
                  <ValRow label="Scale difference" value={report.scaleDifference} unit={documentUnit} precision={precision} />
                  <ValRow label="Neutral fret" value={report.neutralFret} unit="" precision={0} />
                  <ValRow label="Nut to last fret (bass)" value={report.lastFretBass} unit={documentUnit} precision={precision} />
                  <ValRow label="Nut to last fret (treble)" value={report.lastFretTreble} unit={documentUnit} precision={precision} />
                  <ValRow label="Nut to heel end (bass)" value={report.heelEndBass} unit={documentUnit} precision={precision} />
                  <ValRow label="Nut to heel end (treble)" value={heelEndTreble} unit={documentUnit} precision={precision} />
                </>
              )}
              {!report.isMultiScale && (
                <>
                  <div className="border-t border-border/50 my-1.5" />
                  <ValRow label="Nut to last fret" value={report.lastFretBass} unit={documentUnit} precision={precision} />
                  <ValRow label="Nut to heel end" value={report.heelEndBass} unit={documentUnit} precision={precision} />
                  <div className="text-xs text-muted-foreground/70 italic mt-1">
                    Single-scale (straight frets)
                  </div>
                </>
              )}
            </div>
          </ReportSection>

          {/* Fret Position Table */}
          <ReportSection title={`Fret Positions (${report.fretCount} frets)`} icon={Music}>
            <CopyFretTable text={fretTableText(report, documentUnit, precision)} />
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-border">
                    <th className="py-1 pr-2 text-left text-muted-foreground font-medium">Fret</th>
                    {report.isMultiScale ? (
                      <>
                        <th className="py-1 px-2 text-right text-muted-foreground font-medium">Dist (B)</th>
                        <th className="py-1 px-2 text-right text-muted-foreground font-medium">Dist (T)</th>
                        <th className="py-1 px-2 text-right text-muted-foreground font-medium">Spc (B)</th>
                        <th className="py-1 pl-2 text-right text-muted-foreground font-medium">Spc (T)</th>
                      </>
                    ) : (
                      <>
                        <th className="py-1 px-2 text-right text-muted-foreground font-medium">Distance</th>
                        <th className="py-1 pl-2 text-right text-muted-foreground font-medium">Spacing</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {report.fretPositions.map((fp) => (
                    <tr
                      key={fp.fret}
                      className={[
                        "border-b border-border/30",
                        fp.fret === 12 ? "bg-primary/5 font-medium" : "",
                      ].join(" ")}
                    >
                      <td className="py-0.5 pr-2 tabular-nums">{fp.fret}</td>
                      {report.isMultiScale ? (
                        <>
                          <td className="py-0.5 px-2 text-right tabular-nums">{fp.distanceBass.toFixed(precision)}</td>
                          <td className="py-0.5 px-2 text-right tabular-nums">{fp.distanceTreble.toFixed(precision)}</td>
                          <td className="py-0.5 px-2 text-right tabular-nums text-muted-foreground">{fp.spacingBass.toFixed(precision)}</td>
                          <td className="py-0.5 pl-2 text-right tabular-nums text-muted-foreground">{fp.spacingTreble.toFixed(precision)}</td>
                        </>
                      ) : (
                        <>
                          <td className="py-0.5 px-2 text-right tabular-nums">{fp.distanceBass.toFixed(precision)}</td>
                          <td className="py-0.5 pl-2 text-right tabular-nums text-muted-foreground">{fp.spacingBass.toFixed(precision)}</td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </ReportSection>

          {/* String Layout */}
          <ReportSection title={`String Layout (${report.stringCount} strings)`} icon={Guitar}>
            <div className="space-y-1">
              {report.strings
                .slice(0, report.stringCount)
                .map((s) => (
                  <div key={s.number} className="flex items-center justify-between py-0.5">
                    <span className="text-xs text-muted-foreground">String {s.number}</span>
                    <span className="text-xs tabular-nums font-medium">
                      {s.gauge > 0 ? `${s.gauge.toFixed(precision)} ${documentUnit}` : "—"}
                    </span>
                  </div>
                ))}
              <div className="border-t border-border/50 my-1.5" />
              <ValRow label="String action" value={report.stringAction} unit={documentUnit} precision={precision} />
              <ValRow label="Nut slot spacing" value={report.nutSlotSpacing} unit={documentUnit} precision={precision} />
              <ValRow label="Nut spacing (total)" value={report.nutSpacing} unit={documentUnit} precision={precision} />
            </div>
          </ReportSection>

          {/* Dimensions */}
          <ReportSection title="Dimensions" icon={Triangle} defaultOpen={false}>
            <div className="space-y-1">
              <div className="text-xs font-semibold text-muted-foreground mt-1 mb-0.5">Overall</div>
              <ValRow label="Length" value={report.guitarLength} unit={documentUnit} precision={precision} />
              <ValRow label="Width" value={report.guitarWidth} unit={documentUnit} precision={precision} />
              <ValRow label="Thickness" value={report.guitarThickness} unit={documentUnit} precision={precision} />

              <div className="border-t border-border/50 my-1.5" />
              <div className="text-xs font-semibold text-muted-foreground mb-0.5">Body</div>
              <ValRow label="Length" value={report.bodyLength} unit={documentUnit} precision={precision} />
              <ValRow label="Width" value={report.bodyWidth} unit={documentUnit} precision={precision} />
              <ValRow label="Thickness" value={report.bodyThickness} unit={documentUnit} precision={precision} />

              <div className="border-t border-border/50 my-1.5" />
              <div className="text-xs font-semibold text-muted-foreground mb-0.5">Neck</div>
              <ValRow label="Thickness @ 1st fret" value={report.neckThickness1st} unit={documentUnit} precision={precision} />
              <ValRow label="Thickness @ 12th fret" value={report.neckThickness12th} unit={documentUnit} precision={precision} />

              <div className="border-t border-border/50 my-1.5" />
              <div className="text-xs font-semibold text-muted-foreground mb-0.5">Headstock</div>
              <ValRow label="Length" value={report.headstockLength} unit={documentUnit} precision={precision} />
              <ValRow label="Width" value={report.headstockWidth} unit={documentUnit} precision={precision} />
              <ValRow label="Thickness" value={report.headstockThickness} unit={documentUnit} precision={precision} />
            </div>
          </ReportSection>

        </div>
      </ScrollArea>
    </div>
  )
}
