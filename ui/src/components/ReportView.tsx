import { useMemo, useState, type ReactNode } from "react"
import { ReportBoard } from "@/components/board/ReportBoard"
import { Bench, Figures, Panel } from "@/components/page/Panel"
import { SegmentedControl } from "@/components/SegmentedControl"
import { ScrollArea } from "@/components/ui/scroll-area"
import { useWidePalette } from "@/hooks/useWidePalette"
import { scaleText } from "@/lib/board-picture"
import type { DesignReport } from "@/lib/design-report"
import { figureText, type Column, type FigurePanel, type FretView } from "@/lib/fretboard-report"
import { MARKED_FRETS } from "@/lib/fretboard-shape"
import { convertLength } from "@/lib/guitar-math"
import { isMetricUnit } from "@/lib/units"

/** How thick a string is drawn, in pixels per inch */
const GAUGE_SCALE = 75

const TABLE = "border-collapse self-start text-xs tabular-nums wide:text-sm"
const HEAD = "whitespace-pre pb-1.5 pl-2 text-right align-bottom font-medium leading-tight wide:pl-3"
const CELL = "whitespace-nowrap py-0.5 pl-2 text-right wide:pl-3"
const LINE = "border-b border-border/30 last:border-b-0"

/** What the fret table and the drawing point at */
interface Pointing {
  fret: number | null
  onFretChange: (fret: number | null) => void
}

/** What a table row for a fret needs to be picked out, and to pick it out elsewhere. */
function pointAt(fret: number, { fret: picked, onFretChange }: Pointing) {
  return {
    className: `${LINE} ${fret === picked ? "bg-sky-500/20" : ""}`,
    onMouseEnter: () => onFretChange(fret),
    onMouseLeave: () => onFretChange(null),
  }
}

function Note({ children }: { children: ReactNode }) {
  return <p className="mb-3 text-xs leading-relaxed text-muted-foreground">{children}</p>
}

function FretRows({ frets, columns, text, pointing }: {
  frets: number[]
  columns: Column[]
  text: (value: number | null, column: Column) => string
  pointing: Pointing
}) {
  return (
    <table className={`min-w-max flex-1 ${TABLE}`}>
      <thead className="text-muted-foreground">
        <tr className="border-b border-border">
          <th className="pb-1.5 pl-2 text-left align-bottom font-medium">Fret</th>
          {columns.map((column) => <th key={column.label} className={`${HEAD} last:pr-2`}>{column.label}</th>)}
        </tr>
      </thead>
      <tbody>
        {frets.map((fret) => (
          <tr key={fret} {...pointAt(fret, pointing)}>
            <td className="whitespace-nowrap py-0.5 pl-2">
              <span className="inline-block w-4 wide:w-5">{fret}</span>
              {MARKED_FRETS.includes(fret) && (
                <span aria-hidden className="ml-1 text-primary">{fret % 12 === 0 ? "●●" : "●"}</span>
              )}
            </td>
            {columns.map((column) => (
              <td key={column.label} className={`${CELL} last:pr-2`}>{text(column.values[fret - 1], column)}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function FretPanel({ views, fretCount, text, unit, pointing, action }: {
  views: FretView[]
  fretCount: number
  text: (value: number | null, column: Column) => string
  unit: string
  pointing: Pointing
  action: ReactNode
}) {
  const [chosen, setChosen] = useState(views[0].id)
  const isWide = useWidePalette()
  const view = views.find(({ id }) => id === chosen) ?? views[0]
  const frets = Array.from({ length: fretCount }, (_, i) => i + 1)
  // Two halves beside each other, or one table where they don't fit
  const half = isWide ? Math.ceil(fretCount / 2) : fretCount
  const halves = [frets.slice(0, half), frets.slice(half)].filter((rows) => rows.length > 0)

  return (
    <Panel title="Frets" action={action} className="min-w-0">
      <div className="mb-3 flex flex-col items-start gap-2 wide:flex-row wide:items-center wide:gap-4">
        <SegmentedControl
          label="Measurements in the fret table"
          segments={views.map(({ id, label, hint }) => ({ value: id, label, hint }))}
          value={view.id}
          onChange={setChosen}
        />
        <p className="text-xs leading-relaxed text-muted-foreground">{view.hint} Lengths are in {unit === "in" ? "inches" : unit}.</p>
      </div>
      <div className="flex gap-x-8 gap-y-4 overflow-x-auto wide:flex-wrap">
        {halves.map((rows) => <FretRows key={rows[0]} frets={rows} columns={view.columns} text={text} pointing={pointing} />)}
      </div>
    </Panel>
  )
}

function StringPanel({ report, length }: { report: DesignReport; length: (value: number | null, withUnit?: boolean) => string }) {
  const { strings, evenGap, unit, guitar } = report
  return (
    <Panel title="Strings" className="min-w-0">
      <Note>
        Nut slots are measured from the bass end of the nut to the middle of the string. Nut Slot Spacing puts the middles
        the same distance apart. Even gaps leaves the same space between the strings instead, so thick ones don't crowd each other.
      </Note>
      <div className="overflow-x-auto">
        <table className={`w-full min-w-max ${TABLE}`}>
          <thead className="text-muted-foreground">
            <tr className="border-b border-border">
              <th className="pb-1.5 text-left align-bottom font-medium" colSpan={2}><span className="sr-only">String</span></th>
              <th className={HEAD}>Gauge</th>
              <th className={HEAD}>Length</th>
              <th className={HEAD}>{"Slot at\nthe nut"}</th>
              <th className={HEAD}>{"With\neven gaps"}</th>
            </tr>
          </thead>
          <tbody>
            {strings.map(({ number, gauge, length: ownLength, atNut, atNutEvenGaps }) => (
              <tr key={number} className={LINE}>
                <td className="w-5 py-0.5 text-muted-foreground">{number}</td>
                <td className="min-w-8">
                  <span
                    aria-hidden
                    className="block rounded-full bg-foreground/50"
                    style={{ height: Math.max(convertLength(gauge, unit, "in") * GAUGE_SCALE, 1) }}
                  />
                </td>
                <td className={CELL}>{length(gauge > 0 ? gauge : null, false)}</td>
                <td className={CELL}>{length(ownLength, false)}</td>
                <td className={CELL}>{length(atNut, false)}</td>
                <td className={CELL}>{length(atNutEvenGaps, false)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <dl className="mt-2 border-t border-border/60 pt-2">
        <Row label="Between middles at the nut">{length(report.nutSpacing)}</Row>
        <Row label="Even gap between strings">{length(evenGap)}</Row>
        <Row label="Action">{length(guitar.stringAction)}</Row>
      </dl>
    </Panel>
  )
}

function MarkerPanel({ report, length, pointing }: {
  report: DesignReport
  length: (value: number | null, withUnit?: boolean) => string
  pointing: Pointing
}) {
  const { markers, sideMarkers, from } = report
  const heading = "mb-1 text-xs font-semibold wide:text-sm"
  const fretHead = "pb-1.5 text-left align-bottom font-medium"
  return (
    <Panel title="Markers" className="min-w-0">
      {markers.length === 0 ? <Note>Fret Markers are off in the Options panel, or no fret has one.</Note> : (
        <>
          <Note>To the middle of each marker, on the board and in its bass edge. Off center is toward the bass side, or below 0 toward the treble side.</Note>
          <div className="flex flex-wrap gap-x-8 gap-y-4 overflow-x-auto">
            <div className="flex-1">
              <h3 className={heading}>Along the middle</h3>
              <table className={`w-full min-w-max ${TABLE}`}>
                <thead className="text-muted-foreground">
                  <tr className="border-b border-border">
                    <th className={fretHead}>Fret</th>
                    <th className={HEAD}>From {from}</th>
                    <th className={HEAD}>Off center</th>
                  </tr>
                </thead>
                <tbody>
                  {markers.map(({ fret, fromNut, fromMiddle }) => (
                    <tr key={`${fret} ${fromMiddle}`} {...pointAt(fret, pointing)}>
                      <td className="py-0.5">{fret}</td>
                      <td className={CELL}>{length(fromNut, false)}</td>
                      <td className={CELL}>{length(fromMiddle, false)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex-1">
              <h3 className={heading}>Along the bass edge</h3>
              <table className={`w-full min-w-max ${TABLE}`}>
                <thead className="text-muted-foreground">
                  <tr className="border-b border-border">
                    <th className={fretHead}>Fret</th>
                    <th className={HEAD}>From {from}</th>
                  </tr>
                </thead>
                <tbody>
                  {sideMarkers.map(({ fret, fromNut }) => (
                    <tr key={`${fret} ${fromNut}`} {...pointAt(fret, pointing)}>
                      <td className="py-0.5">{fret}</td>
                      <td className={CELL}>{length(fromNut, false)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </Panel>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-0.5 text-xs wide:py-1 wide:text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="whitespace-nowrap font-medium tabular-nums">{children}</dd>
    </div>
  )
}

function MeasurementPanel({ panel, unit, precision }: { panel: FigurePanel; unit: string; precision: number }) {
  return (
    <Panel title={panel.title} className="mb-3 break-inside-avoid wide:mb-4">
      {panel.note && <Note>{panel.note}</Note>}
      {panel.groups.map(({ title, figures }, i) => (
        <div key={title ?? i} className="border-t border-border/60 py-2 first-of-type:border-t-0 first-of-type:pt-0 last:pb-0">
          {title && <h3 className="text-xs font-semibold wide:text-sm">{title}</h3>}
          <dl>
            {figures.map((figure) => <Row key={figure.label} label={figure.label}>{figureText(figure, unit, precision)}</Row>)}
          </dl>
        </div>
      ))}
    </Panel>
  )
}

/** The report: the fretboard itself, with its measurements around it. */
export function ReportView({ report, precision, copyButton }: {
  report: DesignReport
  precision: number
  copyButton: ReactNode
}) {
  const [fret, setFret] = useState<number | null>(null)
  const isWide = useWidePalette()
  const pointing = useMemo(() => ({ fret, onFretChange: setFret }), [fret])
  const { board, guitar, unit } = report

  const short = (value: number) => `${value.toFixed(isMetricUnit(unit) ? 1 : 3)} ${unit}`
  const length = (value: number | null, withUnit = true) => figureText({ value }, unit, precision, withUnit)
  const cellText = (value: number | null, { kind }: Column) => figureText({ value, kind }, unit, precision, kind === "angle")

  return (
    <ScrollArea className="flex-1 [&>[data-radix-scroll-area-viewport]>div]:!block">
      <div className="mx-auto max-w-[2400px] space-y-3 p-4 wide:space-y-4 wide:px-6 wide:py-5">
        {board ? (
          <Bench className="px-3 pb-3 pt-2 wide:px-5 wide:pb-4 wide:pt-3">
            <ReportBoard board={board} fret={fret} onFretChange={setFret} />
            <Figures
              className="mt-2 !grid grid-cols-[repeat(3,auto)] justify-between border-t border-border/60 pt-3 wide:!flex"
              items={[
                { label: guitar.isMultiScale && isWide ? "Scale length, bass to treble" : "Scale length", value: scaleText(board) },
                { label: "Frets", value: String(guitar.fretCount) },
                { label: "Strings", value: String(guitar.stringCount) },
                { label: "Nut width", value: short(board.shape.nutWidth) },
                { label: "Heel width", value: short(board.shape.heelWidth) },
                { label: "Board length", value: short(board.shape.length) },
              ]}
            />
          </Bench>
        ) : (
          <Bench className="px-5 py-8 text-center text-sm text-muted-foreground">
            These values don't make a fretboard, so it can't be drawn or measured.
          </Bench>
        )}

        <div className="grid items-start gap-3 wide:gap-4 min-[1800px]:grid-cols-2">
          <div className="grid min-w-0 items-start gap-3 wide:grid-cols-2 wide:gap-4 [&>:first-child]:col-span-full">
            <FretPanel
              views={report.fretViews}
              fretCount={guitar.fretPositions.length}
              text={cellText}
              unit={unit}
              pointing={pointing}
              action={copyButton}
            />
            {board && (
              <>
                <StringPanel report={report} length={length} />
                <MarkerPanel report={report} length={length} pointing={pointing} />
              </>
            )}
          </div>
          <div className="-mb-3 gap-3 medium:columns-2 wide:-mb-4 wide:columns-3 wide:gap-4">
            {report.panels.map((panel) => <MeasurementPanel key={panel.title} panel={panel} unit={unit} precision={precision} />)}
          </div>
        </div>
      </div>
    </ScrollArea>
  )
}
