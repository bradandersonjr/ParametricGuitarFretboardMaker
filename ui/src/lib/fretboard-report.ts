import type { FretboardProfile } from "@/lib/fretboard-profile"
import {
  add, crossing, fretSlots, middle, sub, times, type FretboardShape, type Line, type Point,
} from "@/lib/fretboard-shape"
import { convertLength, type GuitarReport } from "@/lib/guitar-math"
import { isMetricUnit } from "@/lib/units"

// Everything the Reports page lists. All of it follows from the shape and the
// profile, so it was checked against the solid saved in both .f3d files too:
// fret positions, widths, slot lengths, angles, radii, heights, markers, area
// and volume.

export type FigureKind = "length" | "angle" | "area" | "volume" | "count"

export interface Figure {
  label: string
  /** Null when it can't be worked out from the values */
  value: number | string | null
  /** A length unless it says otherwise */
  kind?: FigureKind
}

export interface FigurePanel {
  title: string
  note?: string
  groups: { title?: string; figures: Figure[] }[]
}

export interface Column {
  /** A line break splits a long one in two */
  label: string
  kind?: FigureKind
  values: (number | null)[]
}

/** Columns with a value for every fret, shown one set at a time */
export interface FretView {
  id: string
  label: string
  hint: string
  columns: Column[]
}

export interface StringRow {
  /** 1 is the thinnest */
  number: number
  gauge: number
  length: number
  /** From the bass end of the nut to the middle of the slot */
  atNut: number
  /** The same, with equal gaps between the strings instead of equal centers */
  atNutEvenGaps: number | null
}

export interface MarkerRow {
  fret: number
  fromNut: number
  /** Toward the bass side */
  fromMiddle: number
}

export interface SideMarkerRow {
  fret: number
  fromNut: number
}

const MIDDLE: Line = [{ x: 0, y: 0 }, { x: 1, y: 0 }]
const CURVE_STEPS = 32
const HALF_TURN = 180

const distance = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y)
const lengthOf = ([a, b]: Line) => distance(a, b)
const along = ([a, b]: Line, share: number) => add(a, times(sub(b, a), share))
const degrees = (radians: number) => (radians * HALF_TURN) / Math.PI
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)
/** How far a line across the board leans. Above 0, its treble end is closer to the bridge. */
const leanOf = ([bass, treble]: Line) => degrees(Math.atan2(treble.x - bass.x, bass.y - treble.y))

/** A figure as text, with its unit unless it stands under a heading that has it. */
export function figureText({ value, kind = "length" }: Omit<Figure, "label">, unit: string, precision: number, withUnit = true): string {
  if (value === null || (typeof value === "number" && !Number.isFinite(value))) return "—"
  if (typeof value === "string") return value
  const isMetric = isMetricUnit(unit)
  // Areas and volumes in mm are too long to read
  const larger = isMetric ? "cm" : "in"
  const perLarger = convertLength(1, unit, larger)
  const [size, digits, suffix] = {
    length: [value, precision, ` ${unit}`],
    angle: [value, 3, "°"],
    area: [value * perLarger ** 2, isMetric ? 2 : 3, ` ${larger}²`],
    volume: [value * perLarger ** 3, isMetric ? 2 : 3, ` ${larger}³`],
    count: [value, 0, ""],
  }[kind] as [number, number, string]
  // Rounding can leave a minus sign on a zero
  const text = size.toFixed(digits).replace(/^-(?=0\.?0*$)/, "")
  return withUnit ? text + suffix : text
}

/** The unit a column's values are in, for its heading. */
export function columnUnit(kind: FigureKind | undefined, unit: string): string {
  return kind === "angle" ? "°" : kind === "count" ? "" : unit
}

/** The length of a line across the board, measured over its curve. */
function overCurve(line: Line, profile: FretboardProfile): number {
  const points = Array.from({ length: CURVE_STEPS + 1 }, (_, i) => along(line, i / CURVE_STEPS))
  const heights = points.map(profile.surfaceAt)
  return sum(points.slice(1).map((p, i) => Math.hypot(distance(p, points[i]), heights[i + 1] - heights[i])))
}

function areaOf(outline: Point[]): number {
  return Math.abs(sum(outline.map((p, i) => {
    const next = outline[(i + 1) % outline.length]
    return p.x * next.y - next.x * p.y
  }))) / 2
}

/** The volume under the playing surface, from thin slices across the board. */
function volumeOf(outline: Point[], profile: FretboardProfile): number {
  const slices = 400
  const xs = outline.map((p) => p.x)
  const start = Math.min(...xs)
  const step = (Math.max(...xs) - start) / slices
  return sum(Array.from({ length: slices }, (_, slice) => {
    const x = start + (slice + 0.5) * step
    const ys = outline.flatMap((p, i) => {
      const next = outline[(i + 1) % outline.length]
      return (p.x - x) * (next.x - x) < 0 ? [p.y + ((next.y - p.y) * (x - p.x)) / (next.x - p.x)] : []
    })
    const low = Math.min(...ys)
    const width = Math.max(...ys) - low
    // Simpson's rule: the surface is a smooth curve from edge to edge
    const heights = Array.from({ length: 9 }, (_, i) => profile.surfaceAt({ x, y: low + (width * i) / 8 }))
    return step * (width / 24) * sum(heights.map((height, i) => height * (i === 0 || i === 8 ? 1 : i % 2 ? 4 : 2)))
  }))
}

/** What fret positions are measured from. */
export const originOf = (shape: FretboardShape) => (shape.nutSetback > 0 || shape.zeroFret ? "zero fret" : "nut")

/** The sets of columns for the fret table. Without a shape there is only the first. */
export function buildFretViews(report: GuitarReport, shape: FretboardShape | null, profile: FretboardProfile | null): FretView[] {
  const { fretPositions: positions, isMultiScale, scaleLengthBass, scaleLengthTreble, stringCount } = report
  const from = shape ? originOf(shape) : "nut"
  const toBridge = isMultiScale
    ? [
        { label: "To bridge\nbass", values: positions.map((p) => scaleLengthBass - p.distanceBass) },
        { label: "To bridge\ntreble", values: positions.map((p) => scaleLengthTreble - p.distanceTreble) },
      ]
    : [{ label: "To bridge", values: positions.map((p) => scaleLengthBass - p.distanceBass) }]

  const views: FretView[] = [{
    id: "position",
    label: "Position",
    hint: isMultiScale
      ? `From the ${from} along the two outer strings. The gap is from the fret before.`
      : `From the ${from} along the middle of the board. The gap is from the fret before.`,
    columns: isMultiScale
      ? [
          { label: `From ${from}\nbass`, values: positions.map((p) => p.distanceBass) },
          { label: `From ${from}\ntreble`, values: positions.map((p) => p.distanceTreble) },
          { label: "Gap\nbass", values: positions.map((p) => p.spacingBass) },
          { label: "Gap\ntreble", values: positions.map((p) => p.spacingTreble) },
        ]
      : [
          { label: `From ${from}`, values: positions.map((p) => p.distanceBass) },
          { label: "Gap", values: positions.map((p) => p.spacingBass) },
        ],
  }]
  if (!shape) return views

  const frets = shape.across.slice(1)
  const outerStrings = [shape.strings[0], shape.strings[shape.strings.length - 1]]
  const spreads = frets.map((line) => distance(crossing(line, outerStrings[0]), crossing(line, outerStrings[1])))
  views.push({
    id: "strings",
    label: "Strings",
    hint: "The string left to vibrate, how far apart the outer strings are, and the spacing from one string's middle to the next.",
    columns: [
      ...toBridge,
      { label: "Outer\nstrings", values: spreads },
      { label: "Spacing", values: spreads.map((spread) => spread / (stringCount - 1)) },
      { label: "String\nto edge", values: frets.map((line) => distance(line[0], crossing(line, outerStrings[0]))) },
    ],
  })
  views.push({
    id: "slots",
    label: "Slots",
    hint: "Along the fret: the board from edge to edge, its slot, and the wire that covers it over the curve."
      + (isMultiScale ? " Above 0°, the treble end is closer to the bridge." : ""),
    columns: [
      { label: "Board\nwidth", values: frets.map(lengthOf) },
      ...(shape.frets.length > 0 ? [{ label: "Slot\nlength", values: shape.frets.map(lengthOf) }] : []),
      ...(profile ? [{ label: "Fret\nwire", values: frets.map((line) => overCurve(line, profile)) }] : []),
      ...(isMultiScale ? [{ label: "Angle", kind: "angle" as const, values: frets.map(leanOf) }] : []),
    ],
  })
  if (profile) {
    const middles = frets.map((line) => crossing(line, MIDDLE))
    const rises = frets.map(([bass, treble], i) =>
      profile.surfaceAt(middles[i]) - (profile.surfaceAt(bass) + profile.surfaceAt(treble)) / 2)
    views.push({
      id: "surface",
      label: "Surface",
      hint: "The radius and thickness at the middle of the board, how far the middle rises above the edges, and the least wood below the slot.",
      columns: [
        { label: "Radius", values: middles.map((p) => profile.radiusAt(p.x)) },
        { label: "Thickness", values: middles.map(profile.surfaceAt) },
        { label: "Rise", values: rises },
        ...(shape.frets.length > 0 ? [{ label: "Below\nslot", values: shape.frets.map((slot) => woodBelow(slot, profile)) }] : []),
      ],
    })
  }
  return views
}

/** The thinnest wood left under a slot, which is at one of its ends.
 *
 * The depth is square to the curve, so the floor has the same center and a
 * smaller radius. */
function woodBelow(slot: Line, { fretSlot, radiusAt, surfaceAt }: FretboardProfile): number {
  return Math.min(...slot.map(({ x, y }) => {
    const radius = radiusAt(x)
    return surfaceAt({ x, y: 0 }) - radius + Math.sqrt((radius - fretSlot.depth) ** 2 - y * y)
  }))
}

/** Every string, the thinnest first. */
export function buildStringRows(report: GuitarReport, shape: FretboardShape | null): { rows: StringRow[]; evenGap: number | null } {
  if (!shape) return { rows: [], evenGap: null }
  // The shape has the bass string first
  const lines = shape.strings
  const count = lines.length
  const gauges = report.strings.map((string) => string.gauge).reverse()
  const [bassEnd, trebleEnd] = shape.across[0]
  const centers = lines.map(([atNut]) => distance(bassEnd, atNut))

  // Seen along a slanted nut, a string is a little wider than its gauge
  const nut = times(sub(trebleEnd, bassEnd), 1 / distance(bassEnd, trebleEnd))
  const widths = lines.map(([p, q], i) => {
    const string = times(sub(q, p), 1 / distance(p, q))
    return gauges[i] / Math.abs(nut.x * string.y - nut.y * string.x)
  })
  const hasGauges = count > 1 && gauges.every((gauge) => gauge > 0)
  const evenGap = hasGauges
    ? (centers[count - 1] - centers[0] - sum(widths) + (widths[0] + widths[count - 1]) / 2) / (count - 1)
    : null
  const evenGapCenters = widths.reduce<number[]>((all, width, i) =>
    [...all, i === 0 ? centers[0] : all[i - 1] + widths[i - 1] / 2 + (evenGap ?? 0) + width / 2], [])

  const rows = lines.map((line, i): StringRow => ({
    number: count - i,
    gauge: gauges[i],
    length: lengthOf(line),
    atNut: centers[i],
    atNutEvenGaps: evenGap === null ? null : evenGapCenters[i],
  }))
  return { rows: rows.reverse(), evenGap }
}

/** The markers on the playing surface, from the nut. */
export function buildMarkerRows(shape: FretboardShape): MarkerRow[] {
  const start = crossing(shape.across[0], MIDDLE).x
  return shape.markers
    .map((marker, i) => ({ fret: shape.markerFrets[i], fromNut: marker.x - start, fromMiddle: marker.y }))
    .sort((a, b) => a.fret - b.fret)
}

/** The markers in the bass edge: one halfway between two frets, or two that divide it in three. */
export function buildSideMarkerRows(shape: FretboardShape): SideMarkerRow[] {
  const start = shape.across[0][0]
  return [...new Set(shape.markerFrets)].sort((a, b) => a - b).flatMap((fret) => {
    const isPair = shape.markerFrets.filter((other) => other === fret).length > 1
    const edge: Line = [shape.across[fret - 1][0], shape.across[fret][0]]
    return (isPair ? [1 / 3, 2 / 3] : [1 / 2]).map((share) => ({ fret, fromNut: distance(start, along(edge, share)) }))
  })
}

/** The measurements beside the tables, or none if the values don't make a fretboard. */
export function buildFigurePanels(report: GuitarReport, shape: FretboardShape | null, profile: FretboardProfile | null): FigurePanel[] {
  if (!shape) return []
  const { isMultiScale, fretCount, stringCount, scaleLengthBass, scaleLengthTreble } = report
  const from = originOf(shape)
  const From = from[0].toUpperCase() + from.slice(1)
  const nut = shape.across[0]
  const lastFret = shape.across[fretCount]
  const bridge: Line = [shape.strings[0][1], shape.strings[stringCount - 1][1]]
  const xs = shape.outline.map((p) => p.x)
  const ys = shape.outline.map((p) => p.y)
  const heelTip = Math.max(...xs)
  /** Edge to edge, square to the middle line */
  const widthAcross = (line: Line) => line[0].y - line[1].y
  const edgeLean = Math.atan2(shape.across[fretCount][0].y - nut[0].y, lastFret[0].x - nut[0].x)
  const hasTwelve = fretCount > 12

  const panels: FigurePanel[] = [{
    title: "Scale and bridge",
    note: "The bridge is where the scale length ends. Saddles usually sit a little further back, so the guitar plays in tune."
      + (isMultiScale ? " String spacing is along its slant." : ""),
    groups: [
      {
        figures: isMultiScale
          ? [
              { label: "Scale length, bass", value: scaleLengthBass },
              { label: "Scale length, treble", value: scaleLengthTreble },
              { label: "Difference", value: report.scaleDifference },
              { label: "Neutral fret", value: report.neutralFret, kind: "count" },
            ]
          : [{ label: "Scale length", value: scaleLengthBass }],
      },
      {
        title: `${From} to`,
        figures: isMultiScale
          ? [
              { label: "Last fret, bass", value: report.lastFretBass },
              { label: "Last fret, treble", value: report.lastFretTreble },
              { label: "Heel end, bass", value: shape.heelEndBass },
              { label: "Heel end, treble", value: shape.heelEndTreble },
            ]
          : [
              { label: "Last fret", value: report.lastFretBass },
              { label: "Heel end", value: shape.heelEndBass },
            ],
      },
      {
        title: "Bridge",
        figures: [
          ...(isMultiScale
            ? [
                { label: "Last fret to bridge, bass", value: scaleLengthBass - report.lastFretBass },
                { label: "Last fret to bridge, treble", value: scaleLengthTreble - report.lastFretTreble },
              ]
            : [{ label: "Last fret to bridge", value: scaleLengthBass - report.lastFretBass }]),
          { label: "End of board to bridge", value: crossing(bridge, MIDDLE).x - heelTip },
          { label: "Outer strings", value: lengthOf(bridge) },
          { label: "String spacing", value: lengthOf(bridge) / (stringCount - 1) },
        ],
      },
    ],
  }]
  const boardPanel: FigurePanel = {
    title: "Board",
    groups: [
      {
        title: "Width",
        figures: [
          { label: "At the nut", value: shape.nutWidth },
          ...(hasTwelve ? [{ label: "At fret 12", value: widthAcross(shape.across[12]) }] : []),
          { label: "At the last fret", value: widthAcross(lastFret) },
          { label: "At the heel, before rounding", value: shape.heelWidth },
          { label: "Taper, both edges", value: degrees(2 * edgeLean), kind: "angle" },
        ],
      },
      {
        title: "Wood",
        figures: [
          { label: "Longest", value: heelTip - Math.min(...xs) },
          { label: "Widest", value: Math.max(...ys) - Math.min(...ys) },
          { label: "Glue area", value: areaOf(shape.outline), kind: "area" },
          ...(profile ? [{ label: "Volume before slots", value: volumeOf(shape.outline, profile), kind: "volume" as const }] : []),
        ],
      },
    ],
  }

  const slots = fretSlots(shape)
  const wires = profile ? (shape.zeroFret ? shape.across : shape.across.slice(1)).map((line) => overCurve(line, profile)) : []
  const nutLine: Line | null = shape.nut.length > 0
    ? [middle(shape.nut[0], shape.nut[3]), middle(shape.nut[1], shape.nut[2])]
    : null
  const slotAtMiddle = nutLine && profile ? profile.surfaceAt(crossing(nutLine, MIDDLE)) - profile.nutSlot.floor : null
  if (profile) {
    panels.push({
      title: "Nut",
      groups: [
        {
          title: "Slot",
          figures: nutLine
            ? [
                { label: "Length", value: lengthOf(nutLine) },
                { label: "Width", value: profile.nutSlot.width },
                { label: "Depth at the middle", value: slotAtMiddle },
                { label: "Wood below", value: profile.nutSlot.floor },
              ]
            : [{ label: "Slot", value: "Not cut" }],
        },
        {
          title: "Nut",
          figures: [
            { label: "Height", value: profile.nutHeight },
            ...(slotAtMiddle !== null ? [{ label: "Above the board", value: profile.nutHeight - slotAtMiddle }] : []),
          ],
        },
      ],
    })
    panels.push({
      title: "Slots and wire",
      note: isMultiScale ? "Above 0°, the treble end is closer to the bridge." : undefined,
      groups: [
        {
          title: "Slots",
          figures: slots.length > 0
            ? [
                { label: "Slots to cut", value: slots.length, kind: "count" },
                { label: "Width", value: profile.fretSlot.width },
                { label: "Depth", value: profile.fretSlot.depth },
                { label: "Shortest", value: Math.min(...slots.map(lengthOf)) },
                { label: "Longest", value: Math.max(...slots.map(lengthOf)) },
                { label: "All slots together", value: sum(slots.map(lengthOf)) },
                { label: "Least wood below", value: Math.min(...slots.map((slot) => woodBelow(slot, profile))) },
              ]
            : [{ label: "Slots", value: "Not cut" }],
        },
        {
          title: "Wire, edge to edge over the curve",
          figures: [
            { label: "Shortest", value: Math.min(...wires) },
            { label: "Longest", value: Math.max(...wires) },
            { label: "All frets together", value: sum(wires) },
            { label: "Crown width", value: profile.crown.width },
            { label: "Crown height", value: profile.crown.height },
          ],
        },
        ...(isMultiScale ? [{
          title: "Angle",
          figures: [
            { label: From, value: leanOf(nut), kind: "angle" as const },
            { label: "Last fret", value: leanOf(lastFret), kind: "angle" as const },
            { label: "Bridge", value: leanOf(bridge), kind: "angle" as const },
          ],
        }] : []),
      ],
    })
    panels.push({
      title: "Radius and thickness",
      groups: [
        {
          title: "Radius",
          figures: [
            { label: "At the nut", value: profile.radiusAt(nut[0].x) },
            ...(hasTwelve ? [{ label: "At fret 12", value: profile.radiusAt(crossing(shape.across[12], MIDDLE).x) }] : []),
            { label: "At the heel", value: profile.radiusAt(shape.heelEnd[0].x) },
          ],
        },
        {
          title: "Thickness",
          figures: [
            { label: "Middle, at the nut", value: profile.surfaceAt(crossing(nut, MIDDLE)) },
            ...(hasTwelve ? [{ label: "Middle, at fret 12", value: profile.surfaceAt(crossing(shape.across[12], MIDDLE)) }] : []),
            { label: "Middle, at the heel", value: profile.surfaceAt(crossing(shape.heelEnd, MIDDLE)) },
            { label: "Along the edges", value: profile.surfaceAt(nut[0]) },
          ],
        },
      ],
    })
  }
  panels.push(boardPanel)
  return panels
}

/** What the design says about the rest of the guitar. */
export function buildGuitarPanel(report: GuitarReport, shape: FretboardShape | null, profile: FretboardProfile | null): FigurePanel {
  const { fretCount } = report
  /** The neck without the fretboard on it */
  const neckAlone = (fret: number, thickness: number | null) =>
    shape && profile && thickness !== null && fret <= fretCount
      ? [{ label: `Without the board, fret ${fret}`, value: thickness - profile.surfaceAt(crossing(shape.across[fret], MIDDLE)) }]
      : []
  return {
    title: "Guitar",
    note: "These come from your settings. The model is only the fretboard.",
    groups: [
      { title: "Overall", figures: [
        { label: "Length", value: report.guitarLength },
        { label: "Width", value: report.guitarWidth },
        { label: "Thickness", value: report.guitarThickness },
      ] },
      { title: "Body", figures: [
        { label: "Length", value: report.bodyLength },
        { label: "Width", value: report.bodyWidth },
        { label: "Thickness", value: report.bodyThickness },
      ] },
      { title: "Neck thickness", figures: [
        { label: "At fret 1", value: report.neckThickness1st },
        { label: "At fret 12", value: report.neckThickness12th },
        ...neckAlone(1, report.neckThickness1st),
        ...neckAlone(12, report.neckThickness12th),
      ] },
      { title: "Headstock", figures: [
        { label: "Length", value: report.headstockLength },
        { label: "Width", value: report.headstockWidth },
        { label: "Thickness", value: report.headstockThickness },
      ] },
    ],
  }
}
