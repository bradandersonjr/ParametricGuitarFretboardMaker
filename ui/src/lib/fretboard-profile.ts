import { extractParamValue } from "@/lib/guitar-math"
import type { FretboardShape, Point } from "@/lib/fretboard-shape"
import type { ModelPayload } from "@/types"

// The fretboard's thickness, worked out the way the template builds it, for
// drawing it from the end and the side. Checked against the solid saved in both
// .f3d files. Heights are measured from the bottom, in document units.

export interface FretboardProfile {
  thickness: number
  /** Thickness at the edges, the same from end to end */
  edgeThickness: number
  nutSlot: { width: number; floor: number }
  fretSlot: { width: number; depth: number; inset: number }
  marker: { diameter: number; floor: number }
  sideMarker: { diameter: number; height: number }
  /** Not part of the model, so only drawn as an outline */
  crown: { width: number; height: number }
  nutHeight: number
  stringAction: number
  /** The first is the thinnest string. 0 for one without a gauge. */
  gauges: number[]
  radiusAt: (x: number) => number
  /** Height of the playing surface */
  surfaceAt: (p: Point) => number
}

/** The settings the profile depends on. One that is out of range spoils it. */
export const PROFILE_SETTINGS = [
  "FretboardThickness", "NutRadius", "HeelRadius", "TangWidth", "TangDepth",
  "FretMarkerDepth", "FretMarkerDiaSide", "FretCrownWidth", "FretCrownHeight",
  "NutHeight", "StringAction",
  ...Array.from({ length: 8 }, (_, i) => `StringGauge${i + 1}`),
]

/** How far a circle drops from its top, at a distance from the middle. */
const drop = (radius: number, y: number) => radius - Math.sqrt(radius * radius - y * y)

/** Work out the thickness, or null if the radius is too tight for the board. */
export function buildFretboardProfile(payload: ModelPayload, shape: FretboardShape): FretboardProfile | null {
  const val = (name: string) => extractParamValue(payload, name)
  const thickness = val("FretboardThickness")
  const nutRadius = val("NutRadius")
  const heelRadius = val("HeelRadius")
  if (thickness == null || nutRadius == null || heelRadius == null) return null

  // The edges are straight, at the height the heel's radius leaves them. The
  // nut's radius goes through those, so its top can be lower than the heel's.
  const edgeThickness = thickness - drop(heelRadius, shape.heelEnd[0].y)
  const nutTop = edgeThickness + drop(nutRadius, shape.across[0][0].y)
  if (!(edgeThickness > 0) || !Number.isFinite(nutTop)) return null

  // The radius and the top change evenly between the two
  const nutX = shape.across[0][0].x
  const share = (x: number) => (x - nutX) / (shape.heelEnd[0].x - nutX)
  const radiusAt = (x: number) => nutRadius + (heelRadius - nutRadius) * share(x)
  const surfaceAt = ({ x, y }: Point) => nutTop + (thickness - nutTop) * share(x) - drop(radiusAt(x), y)

  return {
    thickness,
    edgeThickness,
    // The template cuts the nut slot to half the thickness, not to Nut Depth,
    // and centers the side markers at two fifths
    nutSlot: { width: val("NutWidth") ?? 0, floor: thickness / 2 },
    fretSlot: { width: val("TangWidth") ?? 0, depth: val("TangDepth") ?? 0, inset: shape.fretInset },
    marker: { diameter: shape.markerDiameter, floor: thickness - (val("FretMarkerDepth") ?? 0) },
    sideMarker: { diameter: val("FretMarkerDiaSide") ?? 0, height: thickness / 2.5 },
    crown: { width: val("FretCrownWidth") ?? 0, height: val("FretCrownHeight") ?? 0 },
    nutHeight: val("NutHeight") ?? 0,
    stringAction: val("StringAction") ?? 0,
    gauges: Array.from({ length: shape.strings.length }, (_, i) => val(`StringGauge${i + 1}`) ?? 0),
    radiusAt,
    surfaceAt,
  }
}
