import { useMemo, useState } from "react"
import { buildFretboardProfile, PROFILE_SETTINGS, type FretboardProfile } from "@/lib/fretboard-profile"
import { buildFretboardShape, SHAPE_SETTINGS, type FretboardShape } from "@/lib/fretboard-shape"
import { buildGuitarReport, type FretPosition } from "@/lib/guitar-math"
import { drawnStrings, type DrawnString } from "@/lib/string-type"
import type { ModelPayload } from "@/types"

export interface FretboardDrawing {
  shape: FretboardShape
  /** Null if the radius is too tight for the board */
  profile: FretboardProfile | null
  /** The first is fret 1 */
  fretPositions: FretPosition[]
  /** The first is string 1, the thinnest */
  strings: DrawnString[]
  unit: string
}

/** What the studio view draws for the values as they are typed.
 *
 * While they don't make a fretboard, such as when one is half-typed, the last
 * drawing is kept so it doesn't jump or vanish, and `problem` says why. */
export function useFretboardDrawing(payload: ModelPayload | null, validationErrors: Record<string, string>) {
  const hasInvalidValue = [...SHAPE_SETTINGS, ...PROFILE_SETTINGS].some((name) => name in validationErrors)
  const drawing = useMemo((): FretboardDrawing | null => {
    if (!payload || hasInvalidValue) return null
    const shape = buildFretboardShape(payload)
    return shape && {
      shape,
      profile: buildFretboardProfile(payload, shape),
      fretPositions: buildGuitarReport(payload).fretPositions,
      strings: drawnStrings(payload, shape.strings.length),
      unit: payload.documentUnit ?? "in",
    }
  }, [payload, hasInvalidValue])

  const [last, setLast] = useState(drawing)
  if (drawing && drawing !== last) setLast(drawing)
  const problem = drawing || !payload
    ? null
    : hasInvalidValue ? "Updates when all values are in range" : "These values don't make a fretboard"
  return { drawing: drawing ?? last, problem }
}
