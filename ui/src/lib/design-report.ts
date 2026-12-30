import { buildBoardPicture, type BoardPicture } from "@/lib/board-picture"
import { buildFretboardProfile } from "@/lib/fretboard-profile"
import {
  buildFigurePanels, buildFretViews, buildGuitarPanel, buildMarkerRows, buildSideMarkerRows, buildStringRows,
  columnUnit, figureText, originOf,
  type FigurePanel, type FretView, type MarkerRow, type SideMarkerRow, type StringRow,
} from "@/lib/fretboard-report"
import { buildGuitarReport, type GuitarReport } from "@/lib/guitar-math"
import type { ModelPayload } from "@/types"

/** Everything on the Reports page, for showing and for copying. */
export interface DesignReport {
  unit: string
  guitar: GuitarReport
  /** Null if the values don't make a fretboard */
  board: BoardPicture | null
  /** What positions are measured from: the nut, or a zero fret */
  from: string
  fretViews: FretView[]
  strings: StringRow[]
  /** Along the nut, from the middle of one string to the next */
  nutSpacing: number | null
  /** The space between the strings at the nut if it were the same for all */
  evenGap: number | null
  markers: MarkerRow[]
  sideMarkers: SideMarkerRow[]
  panels: FigurePanel[]
}

export function buildDesignReport(payload: ModelPayload): DesignReport {
  const guitar = buildGuitarReport(payload)
  const board = buildBoardPicture(payload)
  const shape = board?.shape ?? null
  const profile = shape && buildFretboardProfile(payload, shape)
  const { rows: strings, evenGap } = buildStringRows(guitar, shape)
  return {
    unit: payload.documentUnit ?? "in",
    guitar,
    board,
    from: shape ? originOf(shape) : "nut",
    fretViews: buildFretViews(guitar, shape, profile),
    strings,
    nutSpacing: strings.length > 1 ? strings[0].atNut - strings[1].atNut : null,
    evenGap,
    markers: shape ? buildMarkerRows(shape) : [],
    sideMarkers: shape ? buildSideMarkerRows(shape) : [],
    panels: [...buildFigurePanels(guitar, shape, profile), buildGuitarPanel(guitar, shape, profile)],
  }
}

// Copied tables are tab-separated, which pastes into spreadsheet cells

const joinCells = (rows: string[][]) => rows.map((row) => row.join("\t")).join("\n")

/** Every column for every fret. */
export function fretTableText({ fretViews, guitar, unit }: DesignReport, precision: number): string {
  const columns = fretViews.flatMap((view) => view.columns)
  return joinCells([
    ["Fret", ...columns.map(({ label, kind }) => `${label.replace("\n", " ")} (${columnUnit(kind, unit)})`)],
    ...guitar.fretPositions.map(({ fret }, i) => [
      String(fret),
      ...columns.map(({ kind, values }) => figureText({ value: values[i], kind }, unit, precision, false)),
    ]),
  ])
}

/** The whole report, a table for each part of it. */
export function reportText(report: DesignReport, precision: number): string {
  const { unit, from, strings, markers, sideMarkers } = report
  const text = (value: number | null) => figureText({ value }, unit, precision, false)
  const parts = [`Frets\n${fretTableText(report, precision)}`]
  if (strings.length > 0) {
    parts.push(`Strings\n${joinCells([
      ["String", ...["Gauge", "Length", "Nut slot at", "Nut slot with even gaps"].map((label) => `${label} (${unit})`)],
      ...strings.map((string) => [
        String(string.number),
        ...[string.gauge > 0 ? string.gauge : null, string.length, string.atNut, string.atNutEvenGaps].map(text),
      ]),
    ])}`)
  }
  if (markers.length > 0) {
    parts.push(`Markers on the board\n${joinCells([
      ["Fret", `From ${from} (${unit})`, `Off center (${unit})`],
      ...markers.map(({ fret, fromNut, fromMiddle }) => [String(fret), text(fromNut), text(fromMiddle)]),
    ])}`)
    parts.push(`Markers in the bass edge\n${joinCells([
      ["Fret", `From ${from} (${unit})`],
      ...sideMarkers.map(({ fret, fromNut }) => [String(fret), text(fromNut)]),
    ])}`)
  }
  for (const { title, groups } of report.panels) {
    parts.push(`${title}\n${joinCells(groups.flatMap((group) => group.figures.map((figure) => [
      group.title ? `${group.title}: ${figure.label}` : figure.label,
      figureText(figure, unit, precision),
    ])))}`)
  }
  return parts.join("\n\n")
}
