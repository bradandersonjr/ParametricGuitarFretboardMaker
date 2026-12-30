import { buildGuitarReport, convertLength, extractParamValue } from "@/lib/guitar-math"
import type { BoardOptions, ModelPayload } from "@/types"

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
  /** Empty without a nut slot */
  nut: Point[]
  /** How far back a zero fret moves the nut */
  nutSetback: number
  fretCount: number
  /** Each fret's slot, which can stop short of the edges. Empty if they aren't cut. */
  frets: Line[]
  /** The slot of a zero fret, at the edge of the nut */
  zeroFret: Line | null
  /** How far the slots stop short of the edges */
  fretInset: number
  /** The edge of the nut, then every fret, from the bass edge to the treble edge */
  across: Line[]
  /** The end beyond the nut */
  front: Line
  /** Where the edges end at the heel, before the curve */
  heelEnd: Line
  heelCurve: Point[]
  /** The rounded corners of the heel, bass side first */
  heelCorners: [Point[], Point[]]
  strings: Line[]
  /** Empty if the markers aren't cut */
  markers: Point[]
  /** Which fret each marker belongs to */
  markerFrets: number[]
  /** The pairs of markers spaced by their setting, bass side first */
  octaveMarkers: Line[]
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
  "BlindFret", "FretCrownWidth", "FretMarkerDiaTop", "FretMarkerOctaveSpacing",
]

/** The options as the templates are saved */
const TEMPLATE_BOARD: BoardOptions = {
  fretSlots: true, nutSlot: true, markers: true, heelFillet: true,
  offsetMarkers: false, zeroFret: false, zeroFretSlot: false,
}

const SINGLE_MARKERS = [3, 5, 7, 9, 15, 17, 19, 21]
const DOUBLE_MARKERS = [12, 24]
export const MARKED_FRETS = [...SINGLE_MARKERS, ...DOUBLE_MARKERS]
// The Offset markers, from the template's sketch. No setting changes these.
const OFFSET_FROM_EDGE_INCHES = 0.25
const OFFSET_PAIR_INCHES = 0.375
/** Up to this fret they are on the bass side, and then on the treble side */
const LAST_BASS_SIDE_FRET = 12
const ARC_STEPS = 24
const MIDDLE: Line = [{ x: 0, y: 0 }, { x: 1, y: 0 }]

export const add = (p: Point, q: Point): Point => ({ x: p.x + q.x, y: p.y + q.y })
export const sub = (p: Point, q: Point): Point => ({ x: p.x - q.x, y: p.y - q.y })
export const times = (p: Point, k: number): Point => ({ x: p.x * k, y: p.y * k })
const dot = (p: Point, q: Point) => p.x * q.x + p.y * q.y
export const middle = (p: Point, q: Point) => times(add(p, q), 0.5)
/** The same point on the other side of the board */
const mirror = ({ x, y }: Point): Point => ({ x, y: -y })
const unit = (p: Point) => times(p, 1 / Math.hypot(p.x, p.y))

/** Where two lines cross, however far each has to be extended. */
export function crossing([a, b]: Line, [c, d]: Line): Point {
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
function heel(bassEdge: Line, trebleEdge: Line, curveRadius: number, fillet: number) {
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
  return { bass, curve: arc(center, bass[bass.length - 1], treble[0]), treble }
}

/** Every slot for a fret, that of a zero fret included. */
export function fretSlots({ frets, zeroFret }: FretboardShape): Line[] {
  return zeroFret ? [zeroFret, ...frets] : frets
}

/** Work out the fretboard's shape, or null if the values don't make one. */
export function buildFretboardShape(payload: ModelPayload): FretboardShape | null {
  const board = payload.board ?? TEMPLATE_BOARD
  const val = (name: string) => board.values?.[name] ?? extractParamValue(payload, name)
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
  const move = (line: Line, by: Point): Line => [add(line[0], by), add(line[1], by)]
  // One string has no spread, but a fret still needs two points to be a line
  const nutHalf = Math.max(nutSpacing / 2, 1e-6)
  const bridgeHalf = Math.max((saddleSpacing * (stringCount - 1)) / 2, 1e-6)
  const neutralOffset = (scaleLengthBass - scaleLengthTreble) * fretShare(report.neutralFret ?? 0)

  // The outer strings lie on lines that mirror each other. The template measures
  // a multi-scale length along the string, but a single one along the middle of
  // the board. The neutral fret moves the treble string along its line.
  const spread = bridgeHalf - nutHalf
  const reach = isMultiScale ? Math.sqrt(scaleLengthBass ** 2 - spread ** 2) : scaleLengthBass
  const alongBass = unit({ x: reach, y: spread })
  const onBassLine = (distance: number) => add({ x: 0, y: nutHalf }, times(alongBass, distance))
  const bass = (share: number) => onBassLine(Math.hypot(reach, spread) * share)
  const trebleLength = isMultiScale ? scaleLengthTreble : Math.hypot(reach, spread)
  const treble = (share: number) => mirror(onBassLine(neutralOffset + trebleLength * share))

  // The bass edge goes through its two corners, each a margin away from the
  // string and square to it. The treble edge mirrors that one.
  const besideBass = (margin: number) => move([bass(0), bass(1)], times({ x: -alongBass.y, y: alongBass.x }, margin))
  const bassNutCorner = crossing([bass(0), treble(0)], besideBass(marginNut))
  const bassHeelX = bassNutCorner.x + heelEndBass
  const bassEnd = crossing(besideBass(marginHeel), [{ x: bassHeelX, y: 0 }, { x: bassHeelX, y: 1 }])
  const bassSide: Line = [bassNutCorner, bassEnd]
  const trebleSide: Line = [mirror(bassNutCorner), mirror(bassEnd)]

  /** The line of a fret from edge to edge. Fret 0 is the edge of the nut. */
  const acrossAt = (fret: number): Line => {
    const line: Line = [bass(fretShare(fret)), treble(fretShare(fret))]
    return [crossing(line, bassSide), crossing(line, trebleSide)]
  }
  // The inset is square to the edge. Slots that run out through the edges have
  // a negative one.
  const fretInset = Math.max(val("BlindFret") ?? 0, 0)
  const alongEdge = unit(sub(bassSide[1], bassSide[0]))
  const slotEnds = move(bassSide, times({ x: alongEdge.y, y: -alongEdge.x }, fretInset))
  const shorten = (line: Line): Line => [
    crossing(line, slotEnds),
    crossing(line, [mirror(slotEnds[0]), mirror(slotEnds[1])]),
  ]

  const nutEdge = acrossAt(0)
  const lastFret = acrossAt(fretCount)

  // The heel is parallel to the last fret and starts from the bass edge. The
  // template also has a rounded treble length, but doesn't use it.
  const heelLine = move(lastFret, sub(bassEnd, lastFret[0]))
  const bassEdge: Line = [nutEdge[0], bassEnd]
  const trebleEdge: Line = [nutEdge[1], crossing(heelLine, trebleSide)]

  // The extension is measured along the board, and the nut square to its slot.
  // The slot runs out through both edges. A zero fret moves it back by the
  // width of a crown.
  const frontLine = move(nutEdge, { x: -extension, y: 0 })
  const front: Line = [crossing(frontLine, bassSide), crossing(frontLine, trebleSide)]
  const alongNut = unit(sub(nutEdge[1], nutEdge[0]))
  const beyondNut = (distance: number): Line => {
    const line = move(nutEdge, times({ x: alongNut.y, y: -alongNut.x }, distance))
    return [crossing(line, bassSide), crossing(line, trebleSide)]
  }
  const nutSetback = board.zeroFret ? val("FretCrownWidth") ?? 0 : 0
  const nutBack = beyondNut(nutSetback)
  const nutFront = beyondNut(nutSetback + (val("NutWidth") ?? 0))

  const across = Array.from({ length: fretCount + 1 }, (_, fret) => acrossAt(fret))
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
  const documentUnit = payload.documentUnit ?? "in"
  const offsetFromEdge = convertLength(OFFSET_FROM_EDGE_INCHES, "in", documentUnit)
  const offsetPair = convertLength(OFFSET_PAIR_INCHES, "in", documentUnit)
  /** Halfway between two frets, at the same distance from the edge all along the board */
  const offsetMarkerAt = (fret: number): Point => {
    const isBassSide = fret <= LAST_BASS_SIDE_FRET
    const edge = isBassSide ? bassSide : trebleSide
    const along = unit(sub(edge[1], edge[0]))
    const inward = times({ x: along.y, y: -along.x }, isBassSide ? offsetFromEdge : -offsetFromEdge)
    return crossing([markerAt(fret, 0), markerAt(fret, 1)], move(edge, inward))
  }
  const octaveHalf = (val("FretMarkerOctaveSpacing") ?? 0) / 2
  const isMarked = (fret: number) => board.markers && fret <= fretCount
  const singles = SINGLE_MARKERS.filter(isMarked)
  const doubles = DOUBLE_MARKERS.filter(isMarked)
  const pairs = doubles.map((fret): Line => {
    if (!board.offsetMarkers) return [markerAt(fret, octaveHalf), markerAt(fret, -octaveHalf)]
    const outer = offsetMarkerAt(fret)
    return [outer, markerAt(fret, outer.y - Math.sign(outer.y) * offsetPair)]
  })

  const end = heel(bassEdge, trebleEdge, curveRadius, board.heelFillet ? val("HeelFillet") ?? 0 : 0)
  const outline = [front[0], ...end.bass, ...end.curve, ...end.treble, front[1]]
  const heelEndTreble = trebleEdge[1].x - trebleEdge[0].x
  if (!outline.every((p) => Number.isFinite(p.x + p.y)) || heelEndBass <= 0 || heelEndTreble <= 0) return null
  const xs = outline.map((p) => p.x)

  return {
    outline,
    nut: board.nutSlot ? [nutBack[0], nutBack[1], nutFront[1], nutFront[0]] : [],
    nutSetback,
    fretCount,
    frets: board.fretSlots ? across.slice(1).map(shorten) : [],
    zeroFret: board.zeroFretSlot ? shorten(nutEdge) : null,
    fretInset,
    across,
    front,
    heelEnd: [bassEdge[1], trebleEdge[1]],
    heelCurve: end.curve,
    heelCorners: [end.bass, end.treble],
    strings,
    markers: [...singles.map((fret) => board.offsetMarkers ? offsetMarkerAt(fret) : markerAt(fret, 0)), ...pairs.flat()],
    markerFrets: [...singles, ...doubles.flatMap((fret) => [fret, fret])],
    octaveMarkers: board.offsetMarkers ? [] : pairs,
    markerDiameter: val("FretMarkerDiaTop") ?? 0,
    nutWidth: nutEdge[0].y - nutEdge[1].y,
    heelWidth: bassEdge[1].y - trebleEdge[1].y,
    length: Math.max(...xs) - Math.min(...xs),
    heelEndBass,
    heelEndTreble,
  }
}
