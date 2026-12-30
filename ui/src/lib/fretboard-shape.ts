import { buildGuitarReport, extractParamValue } from "@/lib/guitar-math"
import type { ModelPayload } from "@/types"

// The fretboard from above, worked out the way the template builds it. Checked
// against the coordinates of the solid saved in both .f3d files.
// x runs from the nut toward the bridge and y toward the bass side, in document
// units. The bass string crosses the edge of the nut at x = 0, and y = 0 is the
// middle of the board.

export interface Point {
  x: number
  y: number
}

export type Line = [Point, Point]

export interface FretboardShape {
  outline: Point[]
  nut: Point[]
  frets: Line[]
  strings: Line[]
  markers: Point[]
  markerDiameter: number
  nutWidth: number
  heelWidth: number
  /** The most the board measures along its middle line, curve included */
  length: number
  /** From the nut to the heel end along each edge, before the curve */
  heelEndBass: number
  heelEndTreble: number
}

/** The settings the shape depends on. One that is out of range spoils it. */
export const SHAPE_SETTINGS = [
  "FretCount", "StringCount", "NeutralFret", "ScaleLengthBass", "ScaleLengthTreb",
  "NutSlotSpacing", "SaddleSpacing", "MarginNut", "MarginHeel", "NutLength", "NutWidth",
  "FretboardExtension", "HeelExtension", "HeelCurveRadius", "HeelFillet",
  "BlindFret", "FretMarkerDiaTop", "FretMarkerOctaveSpacing",
]

const SINGLE_MARKERS = [3, 5, 7, 9, 15, 17, 19, 21]
const DOUBLE_MARKERS = [12, 24]
const ARC_STEPS = 24
const MIDDLE: Line = [{ x: 0, y: 0 }, { x: 1, y: 0 }]

const add = (p: Point, q: Point): Point => ({ x: p.x + q.x, y: p.y + q.y })
const sub = (p: Point, q: Point): Point => ({ x: p.x - q.x, y: p.y - q.y })
const times = (p: Point, k: number): Point => ({ x: p.x * k, y: p.y * k })
const dot = (p: Point, q: Point) => p.x * q.x + p.y * q.y
const middle = (p: Point, q: Point) => times(add(p, q), 0.5)
const unit = (p: Point) => times(p, 1 / Math.hypot(p.x, p.y))

/** Where two lines cross, however far each has to be extended. */
function crossing([a, b]: Line, [c, d]: Line): Point {
  const u = sub(b, a)
  const v = sub(d, c)
  const w = sub(c, a)
  return add(a, times(u, (w.x * v.y - w.y * v.x) / (u.x * v.y - u.y * v.x)))
}

/** The crossing of a line and a circle that is furthest along the line. */
function lastCrossing([a, b]: Line, center: Point, radius: number): Point {
  const direction = unit(sub(b, a))
  const toCenter = dot(sub(center, a), direction)
  const nearest = add(a, times(direction, toCenter))
  const away = sub(nearest, center)
  return add(nearest, times(direction, Math.sqrt(radius * radius - dot(away, away))))
}

/** Points along a circle, the short way round. */
function arc(center: Point, from: Point, to: Point): Point[] {
  const radius = Math.hypot(from.x - center.x, from.y - center.y)
  const start = Math.atan2(from.y - center.y, from.x - center.x)
  let sweep = Math.atan2(to.y - center.y, to.x - center.x) - start
  if (sweep > Math.PI) sweep -= 2 * Math.PI
  if (sweep < -Math.PI) sweep += 2 * Math.PI
  return Array.from({ length: ARC_STEPS + 1 }, (_, i) => {
    const angle = start + (sweep * i) / ARC_STEPS
    return { x: center.x + radius * Math.cos(angle), y: center.y + radius * Math.sin(angle) }
  })
}

/** The heel from the bass edge to the treble edge: a curve with rounded corners.
 *
 * The edges end on a line that the curve touches at the middle of the board, so
 * the corners sit behind it. */
function heel(bassEdge: Line, trebleEdge: Line, curveRadius: number, fillet: number): Point[] {
  const across = sub(trebleEdge[1], bassEdge[1])
  const outward = unit({ x: -across.y, y: across.x })
  const tip = crossing([bassEdge[1], trebleEdge[1]], MIDDLE)
  const center = sub(tip, times(outward, curveRadius))

  /** The rounded corner at one edge, from the edge to the curve */
  const corner = (edge: Line, inward: Point): Point[] => {
    const inset = times(inward, fillet)
    const filletCenter = lastCrossing([add(edge[0], inset), add(edge[1], inset)], center, curveRadius - fillet)
    const onCurve = add(center, times(unit(sub(filletCenter, center)), curveRadius))
    return arc(filletCenter, sub(filletCenter, inset), onCurve)
  }
  const normal = (edge: Line, side: number): Point => {
    const along = unit(sub(edge[1], edge[0]))
    return { x: along.y * side, y: -along.x * side }
  }

  const rounded = fillet > 0
    ? [corner(bassEdge, normal(bassEdge, 1)), corner(trebleEdge, normal(trebleEdge, -1)).reverse()]
    : null
  const usable = rounded?.every((points) => points.every((p) => Number.isFinite(p.x + p.y)))
  const [bass, treble] = rounded && usable
    ? rounded
    : [[lastCrossing(bassEdge, center, curveRadius)], [lastCrossing(trebleEdge, center, curveRadius)]]
  return [...bass, ...arc(center, bass[bass.length - 1], treble[0]), ...treble]
}

/** Work out the fretboard's shape, or null if the values don't make one. */
export function buildFretboardShape(payload: ModelPayload): FretboardShape | null {
  const val = (name: string) => extractParamValue(payload, name)
  const report = buildGuitarReport(payload)
  const { fretCount, stringCount, scaleLengthBass, scaleLengthTreble, isMultiScale } = report

  const nutSpacing = report.nutSpacing
  const saddleSpacing = val("SaddleSpacing")
  const marginNut = val("MarginNut")
  const marginHeel = val("MarginHeel")
  const extension = val("FretboardExtension")
  const curveRadius = val("HeelCurveRadius")
  if (
    nutSpacing == null || saddleSpacing == null || marginNut == null || marginHeel == null ||
    extension == null || curveRadius == null || report.heelEndBass == null
  ) return null
  const heelEndBass = report.heelEndBass

  const fretShare = (fret: number) => 1 - Math.pow(2, -fret / 12)
  // One string has no spread, but a fret still needs two points to be a line
  const nutHalf = Math.max(nutSpacing / 2, 1e-6)
  const bridgeHalf = Math.max((saddleSpacing * (stringCount - 1)) / 2, 1e-6)
  const neutralOffset = (scaleLengthBass - scaleLengthTreble) * fretShare(report.neutralFret ?? 0)

  /** An outer string: side is 1 for the bass and -1 for the treble. */
  const outerString = (side: 1 | -1) => {
    const scale = side === 1 ? scaleLengthBass : scaleLengthTreble
    const start = side === 1 ? 0 : neutralOffset
    // The template measures a multi-scale length along the string, but a single
    // one along the middle of the board
    const reach = isMultiScale ? Math.sqrt(scale * scale - (bridgeHalf - nutHalf) ** 2) : scale
    return (share: number): Point => ({
      x: start + reach * share,
      y: side * (nutHalf + (bridgeHalf - nutHalf) * share),
    })
  }
  const bass = outerString(1)
  const treble = outerString(-1)

  // Each edge's line. Where it ends is worked out from the bass side below.
  const heelShare = heelEndBass / scaleLengthBass
  const bassSide: Line = [
    add(bass(0), { x: 0, y: marginNut }),
    add(bass(heelShare), { x: 0, y: marginHeel }),
  ]
  const trebleSide: Line = [
    add(treble(0), { x: 0, y: -marginNut }),
    add(treble(heelShare), { x: 0, y: -marginHeel }),
  ]

  /** The line of a fret from edge to edge. Fret 0 is the edge of the nut. */
  const acrossAt = (fret: number): Line => {
    const line: Line = [bass(fretShare(fret)), treble(fretShare(fret))]
    return [crossing(line, bassSide), crossing(line, trebleSide)]
  }
  /** Shorten both ends. Slots that run out through the edges have a negative inset. */
  const shorten = ([a, b]: Line, inset: number | null): Line => {
    const step = times(unit(sub(b, a)), Math.max(inset ?? 0, 0))
    return [add(a, step), sub(b, step)]
  }

  const nutEdge = acrossAt(0)
  const lastFret = acrossAt(fretCount)
  const move = (line: Line, by: Point): Line => [add(line[0], by), add(line[1], by)]

  // The heel is parallel to the last fret and starts from the bass edge. The
  // template also has a rounded treble length, but doesn't use it.
  const bassStart = nutEdge[0].x + heelEndBass
  const bassEnd = crossing(bassSide, [{ x: bassStart, y: 0 }, { x: bassStart, y: 1 }])
  const heelLine = move(lastFret, sub(bassEnd, lastFret[0]))
  const bassEdge: Line = [nutEdge[0], bassEnd]
  const trebleEdge: Line = [nutEdge[1], crossing(heelLine, trebleSide)]

  // The extension is measured along the board, and the nut square to its slot.
  // The slot runs out through both edges.
  const frontLine = move(nutEdge, { x: -extension, y: 0 })
  const front: Line = [crossing(frontLine, bassSide), crossing(frontLine, trebleSide)]
  const alongNut = unit(sub(nutEdge[1], nutEdge[0]))
  const nutFrontLine = move(nutEdge, times({ x: alongNut.y, y: -alongNut.x }, val("NutWidth") ?? 0))
  const nutFront: Line = [crossing(nutFrontLine, bassSide), crossing(nutFrontLine, trebleSide)]

  const frets = Array.from({ length: fretCount }, (_, i) => acrossAt(i + 1))
  const strings = Array.from({ length: stringCount }, (_, i): Line => {
    const share = stringCount > 1 ? i / (stringCount - 1) : 0.5
    const between = (p: Point, q: Point) => add(p, times(sub(q, p), share))
    return [between(bass(0), treble(0)), between(bass(1), treble(1))]
  })

  /** Halfway between two frets, at a distance from the middle of the board. */
  const markerAt = (fret: number, y: number): Point => {
    const level: Line = [{ x: 0, y }, { x: 1, y }]
    return middle(crossing(acrossAt(fret - 1), level), crossing(acrossAt(fret), level))
  }
  const octaveHalf = (val("FretMarkerOctaveSpacing") ?? 0) / 2
  const markers = [
    ...SINGLE_MARKERS.filter((fret) => fret <= fretCount).map((fret) => markerAt(fret, 0)),
    ...DOUBLE_MARKERS.filter((fret) => fret <= fretCount)
      .flatMap((fret) => [markerAt(fret, octaveHalf), markerAt(fret, -octaveHalf)]),
  ]

  const outline = [front[0], ...heel(bassEdge, trebleEdge, curveRadius, val("HeelFillet") ?? 0), front[1]]
  const heelEndTreble = trebleEdge[1].x - trebleEdge[0].x
  if (!outline.every((p) => Number.isFinite(p.x + p.y)) || heelEndBass <= 0 || heelEndTreble <= 0) return null
  const xs = outline.map((p) => p.x)

  return {
    outline,
    nut: [nutEdge[0], nutEdge[1], nutFront[1], nutFront[0]],
    frets: frets.map((line) => shorten(line, val("BlindFret"))),
    strings,
    markers,
    markerDiameter: val("FretMarkerDiaTop") ?? 0,
    nutWidth: nutEdge[0].y - nutEdge[1].y,
    heelWidth: bassEdge[1].y - trebleEdge[1].y,
    length: Math.max(...xs) - Math.min(...xs),
    heelEndBass,
    heelEndTreble,
  }
}
