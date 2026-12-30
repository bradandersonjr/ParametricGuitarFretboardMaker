import { useId, useMemo, useState } from "react"
import { ChevronDown, ChevronRight } from "lucide-react"
import { buildFretboardShape, type FretboardShape, type Point } from "@/lib/fretboard-shape"
import { isMetricUnit } from "@/lib/units"
import type { ModelPayload } from "@/types"

// Drawn as the model lies in Fusion's Top view: nut on the right, bass side up.
// SVG's y runs down, so both axes are flipped.
const NO_SHAPE = "These values don't make a fretboard"

const at = (p: Point) => `${-p.x} ${-p.y}`
const closed = (points: Point[]) => `M${points.map(at).join("L")}Z`

function Drawing({ shape }: { shape: FretboardShape }) {
  const clipId = useId()
  const xs = shape.outline.map((p) => -p.x)
  const ys = shape.outline.map((p) => -p.y)
  // Room for the outline's own thickness
  const pad = shape.length * 0.004
  const left = Math.min(...xs) - pad
  const top = Math.min(...ys) - pad
  const outline = closed(shape.outline)

  return (
    <svg
      viewBox={`${left} ${top} ${Math.max(...xs) + pad - left} ${Math.max(...ys) + pad - top}`}
      className="block w-full max-h-32"
      role="img"
      aria-label={`Fretboard from above: ${shape.frets.length} frets, ${shape.strings.length} strings`}
    >
      <clipPath id={clipId}><path d={outline} /></clipPath>
      <path d={outline} className="fill-primary/40" />
      <g clipPath={`url(#${clipId})`} fill="none">
        <path d={closed(shape.nut)} className="fill-foreground/60" />
        {shape.markers.map((p, i) => (
          <circle key={i} cx={-p.x} cy={-p.y} r={shape.markerDiameter / 2} className="fill-foreground/60" />
        ))}
        <path
          d={shape.strings.map(([a, b]) => `M${at(a)}L${at(b)}`).join("")}
          className="stroke-foreground/30"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d={shape.frets.map(([a, b]) => `M${at(a)}L${at(b)}`).join("")}
          className="stroke-foreground/80"
          vectorEffect="non-scaling-stroke"
        />
      </g>
      <path d={outline} fill="none" className="stroke-foreground/80" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

/** A drawing of the fretboard that follows the values as they are typed. */
export function FretboardPreview({
  payload,
  hasInvalidValue,
  open,
  onOpenChange,
}: {
  /** The payload plus the values not applied yet */
  payload: ModelPayload
  /** True while a setting the drawing uses is out of range, such as half-typed */
  hasInvalidValue: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const shape = useMemo(
    () => (open && !hasInvalidValue ? buildFretboardShape(payload) : null),
    [payload, hasInvalidValue, open],
  )
  // Kept so the drawing doesn't jump or vanish while a value is being typed
  const [lastShape, setLastShape] = useState<FretboardShape | null>(null)
  if (shape && shape !== lastShape) setLastShape(shape)
  const shown = shape ?? lastShape

  const unit = payload.documentUnit ?? "in"
  const size = (value: number) => `${value.toFixed(isMetricUnit(unit) ? 1 : 3)} ${unit}`

  return (
    <section className="shrink-0 border-b border-border px-4 py-2">
      <button
        className="flex items-center gap-1.5 text-xs font-semibold font-heading"
        aria-expanded={open}
        onClick={() => onOpenChange(!open)}
      >
        {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
        Preview
      </button>
      {open && shown && (
        <div className="pt-2">
          <div className={shape ? "" : "opacity-40"}><Drawing shape={shown} /></div>
          <div className="mt-1.5 flex justify-between gap-3 text-xs text-muted-foreground tabular-nums">
            {shape ? (
              <>
                <span>Heel {size(shape.heelWidth)}</span>
                <span>Length {size(shape.length)}</span>
                <span>Nut {size(shape.nutWidth)}</span>
              </>
            ) : (
              <span>{hasInvalidValue ? "Updates when all values are in range" : NO_SHAPE}</span>
            )}
          </div>
        </div>
      )}
      {open && !shown && (
        <p className="pt-1 text-xs text-muted-foreground">{NO_SHAPE}</p>
      )}
    </section>
  )
}
