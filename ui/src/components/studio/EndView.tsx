import { CUT_FILL, useDrawingStyle } from "@/hooks/useDrawingStyle"
import type { FretboardProfile } from "@/lib/fretboard-profile"
import { crossing, type FretboardShape, type Line, type Point } from "@/lib/fretboard-shape"
import { convertLength } from "@/lib/guitar-math"
import { isMetricUnit } from "@/lib/units"

const MARGIN_X = 4
/** Room below the board for the names of the sides */
const NAME_ROOM = 16
const STEPS = 40
/** Radii from here on are drawn as flat, which is how the Flat mode is stored */
const FLAT_INCHES = 5000

const LIT_FILL = "fill-sky-500/40 dark:fill-sky-400/40"
const LIT_LINE = "stroke-sky-600 dark:stroke-sky-300"

/** The board cut across at the nut, a fret or the heel, with the bass side on the left. */
export function EndView({ shape, profile, unit, station, setting, isPicked, width }: {
  shape: FretboardShape
  profile: FretboardProfile
  unit: string
  station: number
  setting: string | null
  isPicked: boolean
  width: number
}) {
  const { style } = useDrawingStyle()
  const isNut = station === 0
  const isFret = !isNut && station < shape.across.length
  const line: Line = isNut || isFret ? shape.across[station] : shape.heelEnd
  const [bassEdge, trebleEdge] = line
  const { crown, fretSlot, nutSlot, stringAction } = profile
  // At the edge of the nut there is either its slot or that of a zero fret,
  // which moves the nut back
  const hasFretSlot = isNut ? shape.zeroFret !== null : isFret && shape.frets.length > 0
  const hasNutSlot = isNut && shape.nut.length > 0 && shape.nutSetback === 0

  // The same scale at every station, so the taper shows
  const scale = (width - 2 * MARGIN_X) / Math.max(shape.nutWidth, shape.heelWidth)
  const above = crown.height + stringAction + Math.max(...profile.gauges)
  const base = 4 + (above + profile.thickness) * scale
  const at = (y: number, height: number) => `${(width / 2 - y * scale).toFixed(2)} ${(base - height * scale).toFixed(2)}`

  /** Points along the cut from one distance to another, both from the middle */
  const surface = (from: number, to: number, offset = 0): string[] =>
    Array.from({ length: STEPS + 1 }, (_, i) => {
      const y = from + ((to - from) * i) / STEPS
      const share = (y - bassEdge.y) / (trebleEdge.y - bassEdge.y)
      return at(y, profile.surfaceAt({ x: bassEdge.x + (trebleEdge.x - bassEdge.x) * share, y }) + offset)
    })
  const open = (points: string[]) => `M${points.join("L")}`
  const closed = (points: string[]) => `${open(points)}Z`

  const top = surface(bassEdge.y, trebleEdge.y)
  const board = closed([...top, at(trebleEdge.y, 0), at(bassEdge.y, 0)])
  // A slot that runs out through the edges is drawn to them
  const [slotBass, slotTreble] = [bassEdge.y - fretSlot.inset, trebleEdge.y + fretSlot.inset]
  const cut = hasNutSlot
    ? closed([...top, at(trebleEdge.y, nutSlot.floor), at(bassEdge.y, nutSlot.floor)])
    : hasFretSlot
      ? closed([...surface(slotBass, slotTreble), ...surface(slotTreble, slotBass, -fretSlot.depth)])
      : null

  // On the nut the strings rest about as high as the frets
  const rest = crown.height + (isNut ? 0 : stringAction)
  const strings = shape.strings.map((string, i) => {
    const p: Point = crossing(string, line)
    const number = shape.strings.length - i
    const gauge = profile.gauges[number - 1]
    const height = profile.surfaceAt(p) + rest
    return { number, gauge, y: p.y, bottom: height, center: height + gauge / 2 }
  })
  const [first, second] = strings

  const lit: string[] = []
  if (setting === "NutRadius" || setting === "HeelRadius") lit.push(open(top))
  if (setting === "FretboardThickness") lit.push(open([at(0, 0), at(0, profile.surfaceAt({ x: (bassEdge.x + trebleEdge.x) / 2, y: 0 }))]))
  if (setting === "MarginNut" || setting === "MarginHeel") {
    lit.push(open(surface(bassEdge.y, first.y)), open(surface(strings[strings.length - 1].y, trebleEdge.y)))
  }
  if (setting === "BlindFret" && hasFretSlot) {
    lit.push(open(surface(bassEdge.y, slotBass, -fretSlot.depth / 2)), open(surface(slotTreble, trebleEdge.y, -fretSlot.depth / 2)))
  }
  if (setting === "StringAction" && !isNut) lit.push(open([at(first.y, first.bottom - stringAction), at(first.y, first.bottom)]))
  if ((setting === "NutSlotSpacing" || setting === "SaddleSpacing") && second) {
    lit.push(open([at(first.y, first.center), at(second.y, second.center)]))
  }

  const radius = profile.radiusAt((bassEdge.x + trebleEdge.x) / 2)
  const isFlat = radius >= convertLength(FLAT_INCHES, "in", unit)
  const digits = isMetricUnit(unit) ? 2 : 3
  const facts = [
    isFlat ? "Flat" : `Radius ${radius.toFixed(isMetricUnit(unit) ? 1 : 2)} ${unit}`,
    `Width ${(bassEdge.y - trebleEdge.y).toFixed(digits)} ${unit}`,
    `Edges ${profile.edgeThickness.toFixed(digits)} ${unit} thick`,
  ]

  return (
    <>
      <svg width={width} height={base + NAME_ROOM} className="block" role="img" aria-label={facts.join(", ")}>
        <path d={board} className={`stroke-foreground/80 ${isPicked ? LIT_FILL : CUT_FILL[style]}`} />
        {cut && (
          <path
            d={cut}
            className={`stroke-foreground/80 ${(setting === "TangDepth" || setting === "TangWidth") && hasFretSlot ? "fill-sky-300 dark:fill-sky-600" : "fill-background"}`}
          />
        )}
        {hasFretSlot && (
          <path
            d={closed([...surface(bassEdge.y, trebleEdge.y, crown.height), ...surface(trebleEdge.y, bassEdge.y)])}
            fill="none"
            strokeDasharray="3 2"
            className={setting === "FretCrownHeight" || setting === "FretCrownWidth" ? LIT_LINE : "stroke-foreground/50"}
          />
        )}
        {strings.map(({ number, gauge, y, center }) => (
          <circle
            key={number}
            cx={width / 2 - y * scale}
            cy={base - center * scale}
            r={Math.max((gauge / 2) * scale, 1)}
            className={setting === `StringGauge${number}` ? `${LIT_LINE} ${LIT_FILL}` : "fill-none stroke-foreground/70"}
          />
        ))}
        {lit.map((d, i) => <path key={i} d={d} fill="none" strokeWidth={3} className={LIT_LINE} />)}
        <text x={width / 2 - bassEdge.y * scale} y={base + 12} className="fill-muted-foreground text-[11px]">Bass</text>
        <text x={width / 2 - trebleEdge.y * scale} y={base + 12} textAnchor="end" className="fill-muted-foreground text-[11px]">Treble</text>
      </svg>
      <p className="flex flex-wrap justify-between gap-x-3 text-xs text-muted-foreground tabular-nums">
        {facts.map((fact) => <span key={fact}>{fact}</span>)}
      </p>
    </>
  )
}
