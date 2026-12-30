import { CUT_FILL, useDrawingStyle } from "@/hooks/useDrawingStyle"
import type { FretboardProfile } from "@/lib/fretboard-profile"
import { middle, type FretboardShape } from "@/lib/fretboard-shape"
import { isMetricUnit } from "@/lib/units"

export type SlotKind = "nut" | "fret" | "marker"

/** Room on the left for the thickness */
const LEFT_ROOM = 78
/** Room beside the slot for its depth */
const LABEL_ROOM = 110
/** Room above for a width */
const TOP_ROOM = 16
const DRAWN_HEIGHT = 92
/** In the 11 px labels. Every character of the font is as wide. */
const CHARACTER_WIDTH = 6.7

const LIT_LINE = "stroke-sky-600 dark:stroke-sky-300"
const LIT_CUT = "fill-sky-300 dark:fill-sky-600"
const TEXT = "fill-foreground text-[11px]"

/** One slot cut lengthwise through its middle, with the nut to the right. */
export function SlotView({ kind, shape, profile, unit, station, setting, width }: {
  kind: SlotKind
  shape: FretboardShape
  profile: FretboardProfile
  unit: string
  station: number
  setting: string | null
  width: number
}) {
  const { style } = useDrawingStyle()
  const { thickness, crown, marker, sideMarker, nutHeight } = profile
  const fret = Math.min(Math.max(station, 1), shape.across.length - 1)
  const line = shape.across[kind === "nut" ? 0 : fret]
  // Offset markers are near an edge, where the board is thinner
  const markerPoint = kind === "marker" ? shape.markers[shape.markerFrets.indexOf(fret)] : undefined
  const surface = profile.surfaceAt(markerPoint ?? middle(line[0], line[1]))

  const slot = kind === "nut"
    ? { width: profile.nutSlot.width, floor: profile.nutSlot.floor, isLit: setting === "NutWidth" }
    : kind === "fret"
      ? {
          width: profile.fretSlot.width,
          floor: Math.max(surface - profile.fretSlot.depth, 0),
          isLit: setting === "TangWidth" || setting === "TangDepth",
        }
      : { width: marker.diameter, floor: Math.min(Math.max(marker.floor, 0), surface), isLit: setting === "FretMarkerDiaTop" || setting === "FretMarkerDepth" }
  // A marker's depth is measured from the full thickness, like the setting
  const depth = kind === "marker" ? thickness - Math.max(marker.floor, 0) : surface - slot.floor

  const above = kind === "fret" ? crown.height : kind === "nut" ? Math.max(slot.floor + nutHeight - surface, 0) : 0
  const widest = Math.max(slot.width, crown.width)
  const scale = Math.min(DRAWN_HEIGHT / (surface + above), Math.max(width - LEFT_ROOM - LABEL_ROOM - 12, 40) / widest)
  const base = TOP_ROOM + (surface + above) * scale
  const toY = (height: number) => base - height * scale
  // In the middle, unless that leaves no room for the label
  const middleX = (LEFT_ROOM + width) / 2
  const besideLabel = LABEL_ROOM + (widest / 2) * scale
  const center = kind === "nut" ? Math.max(middleX, LEFT_ROOM + besideLabel) : Math.min(middleX, width - besideLabel)
  const [slotLeft, slotRight] = [center - (slot.width / 2) * scale, center + (slot.width / 2) * scale]
  // The board ends beyond the nut, which can be within the drawing
  const beyondNut = (line[0].x + line[1].x - shape.front[0].x - shape.front[1].x) / 2 - shape.nutSetback
  const right = kind === "nut" ? Math.min(slotLeft + beyondNut * scale, width) : width

  const size = (value: number) => `${Number(value.toFixed(isMetricUnit(unit) ? 2 : 4))} ${unit}`
  const widthLabel = `${size(slot.width)} ${kind === "marker" ? "across" : "wide"}`
  const isThicknessLit = setting === "FretboardThickness"
  const outlineClass = (settings: string[]) =>
    setting !== null && settings.includes(setting) ? LIT_LINE : "stroke-foreground/50"

  return (
    <svg
      width={width}
      height={base + 3}
      className="block"
      role="img"
      aria-label={`${size(slot.width)} wide, ${size(depth)} deep, in a board ${size(thickness)} thick`}
    >
      <rect x={LEFT_ROOM} y={toY(surface)} width={right - LEFT_ROOM} height={surface * scale} className={CUT_FILL[style]} />
      <rect
        x={slotLeft} y={toY(surface)} width={slotRight - slotLeft} height={(surface - slot.floor) * scale}
        className={slot.isLit ? LIT_CUT : "fill-background"}
      />
      {/* The left end is open, because the board goes on */}
      <path
        d={`M${LEFT_ROOM} ${toY(surface)}H${slotLeft}V${toY(slot.floor)}H${slotRight}V${toY(surface)}H${right}${right < width ? "V" : "M"}${right < width ? "" : `${width} `}${base}H${LEFT_ROOM}`}
        fill="none"
        className="stroke-foreground/80"
      />

      {kind === "fret" && (
        <path
          d={`M${center - (crown.width / 2) * scale} ${toY(surface)}a${(crown.width / 2) * scale} ${crown.height * scale} 0 0 1 ${crown.width * scale} 0`}
          fill="none"
          strokeDasharray="3 2"
          className={outlineClass(["FretCrownWidth", "FretCrownHeight"])}
        />
      )}
      {kind === "nut" && (
        <rect
          x={slotLeft} y={toY(slot.floor + nutHeight)} width={slotRight - slotLeft} height={nutHeight * scale}
          fill="none"
          strokeDasharray="3 2"
          className={outlineClass(["NutHeight"])}
        />
      )}
      {kind === "marker" && (
        <>
          <circle
            cx={center} cy={toY(sideMarker.height)} r={(sideMarker.diameter / 2) * scale}
            className={setting === "FretMarkerDiaSide" ? `${LIT_LINE} ${LIT_CUT}` : "fill-background stroke-foreground/80"}
          />
          <text x={center + (sideMarker.diameter / 2) * scale + 6} y={toY(sideMarker.height) + 4} className={TEXT}>
            {size(sideMarker.diameter)} side
          </text>
        </>
      )}

      <text
        x={Math.min(center, width - (widthLabel.length * CHARACTER_WIDTH) / 2)}
        y={11}
        textAnchor="middle"
        className={TEXT}
      >
        {widthLabel}
      </text>
      <text
        x={kind === "nut" ? slotLeft - 6 : slotRight + 6}
        y={toY((surface + slot.floor) / 2) + 4}
        textAnchor={kind === "nut" ? "end" : "start"}
        className={TEXT}
      >
        {size(depth)} deep
      </text>

      <path
        d={`M${LEFT_ROOM - 11} ${toY(thickness)}h6M${LEFT_ROOM - 8} ${toY(thickness)}V${base}M${LEFT_ROOM - 11} ${base}h6`}
        strokeWidth={isThicknessLit ? 3 : 1}
        className={isThicknessLit ? LIT_LINE : "stroke-foreground/60"}
      />
      <text x={LEFT_ROOM - 14} y={toY(thickness / 2) + 4} textAnchor="end" className={TEXT}>{size(thickness)}</text>
    </svg>
  )
}
