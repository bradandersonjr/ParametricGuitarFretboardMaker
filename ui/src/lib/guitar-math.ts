import { isMetricUnit } from "@/lib/units"
import type { ModelPayload, Parameter } from "@/types"

// ── Types ──────────────────────────────────────────────────────────

export interface FretPosition {
  fret: number
  distanceBass: number
  distanceTreble: number
  spacingBass: number
  spacingTreble: number
}

export interface StringInfo {
  number: number
  gauge: number
}

export interface GuitarReport {
  // Scale lengths
  scaleLengthBass: number
  scaleLengthTreble: number
  isMultiScale: boolean

  // Frets
  fretCount: number
  fretPositions: FretPosition[]

  // Strings
  stringCount: number
  strings: StringInfo[]
  stringAction: number
  nutSpacing: number | null
  nutSlotSpacing: number | null

  // Dimensions
  guitarLength: number | null
  guitarWidth: number | null
  guitarThickness: number | null
  bodyLength: number | null
  bodyWidth: number | null
  bodyThickness: number | null
  neckThickness1st: number | null
  neckThickness12th: number | null
  headstockLength: number | null
  headstockWidth: number | null
  headstockThickness: number | null

  // Multi-scale specifics
  neutralFret: number | null
  scaleDifference: number
  lastFretBass: number
  lastFretTreble: number
  heelEndBass: number | null
  heelEndTreble: number | null
}

// ── Helpers ────────────────────────────────────────────────────────

const CM_PER_UNIT: Record<string, number> = { mm: 0.1, cm: 1, m: 100, in: 2.54, ft: 30.48 }

/** Convert a length between units. Unknown units are returned unchanged. */
export function convertLength(value: number, from: string, to: string): number {
  const fromCm = CM_PER_UNIT[from]
  const toCm = CM_PER_UNIT[to]
  if (from === to || fromCm === undefined || toCm === undefined) return value
  return (value * fromCm) / toCm
}

function findParam(payload: ModelPayload, name: string): Parameter | undefined {
  for (const group of payload.groups) {
    const param = group.parameters.find((p) => p.name === name)
    if (param) return param
  }
  return payload.extraParams?.find((p) => p.name === name)
}

/** Extract a numeric parameter value, in document units, from the payload by name.
 *
 * An expression can be a number ("25.5 in"), another parameter's name (Single
 * Scale sets ScaleLengthTreb to "ScaleLengthBass"), or a formula. Numbers and
 * names are resolved here. Only a formula falls back to the raw value, which
 * for a live design is always in Fusion's internal centimeters. */
export function extractParamValue(
  payload: ModelPayload,
  name: string,
  visited: ReadonlySet<string> = new Set(),
): number | null {
  const param = findParam(payload, name)
  if (!param || visited.has(name)) return null

  const documentUnit = payload.documentUnit ?? "in"
  const isLength = param.unitKind === "length"
  const expr = (param.expression ?? param.default ?? "").trim()

  const literal = expr.match(/^(-?(?:\d+\.?\d*|\.\d+))\s*([a-z]*)$/i)
  if (literal) {
    const value = parseFloat(literal[1])
    return isLength ? convertLength(value, literal[2] || documentUnit, documentUnit) : value
  }

  if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(expr)) {
    const referenced = extractParamValue(payload, expr, new Set([...visited, name]))
    if (referenced != null) return referenced
  }

  if (param.value == null) return null
  return isLength && payload.mode === "live"
    ? convertLength(param.value, "cm", documentUnit)
    : param.value
}

// ── Computations ───────────────────────────────────────────────────

/**
 * Compute fret positions using the 12-TET formula:
 * distance_from_nut(n) = scale_length * (1 - 1/2^(n/12))
 */
export function computeFretPositions(
  scaleLengthBass: number,
  scaleLengthTreble: number,
  fretCount: number
): FretPosition[] {
  const positions: FretPosition[] = []
  let prevBass = 0
  let prevTreble = 0

  for (let n = 1; n <= fretCount; n++) {
    const distBass = scaleLengthBass * (1 - 1 / Math.pow(2, n / 12))
    const distTreble = scaleLengthTreble * (1 - 1 / Math.pow(2, n / 12))
    positions.push({
      fret: n,
      distanceBass: distBass,
      distanceTreble: distTreble,
      spacingBass: distBass - prevBass,
      spacingTreble: distTreble - prevTreble,
    })
    prevBass = distBass
    prevTreble = distTreble
  }

  return positions
}

/** Distance from the nut to the heel end of the fretboard, along one edge.
 *
 * This is the template's FretboardLengthBassRND and FretboardLengthTrebRND,
 * which are formulas and so are not sent to the palette. They round the last
 * fret to the nearest 1/8 of the template's own unit, then add the extension. */
function heelEnd(lastFret: number, heelExtension: number | null, documentUnit: string): number | null {
  if (heelExtension == null) return null
  const templateUnit = isMetricUnit(documentUnit) ? "mm" : "in"
  const rounded = Math.round(convertLength(lastFret, documentUnit, templateUnit) * 8) / 8
  return convertLength(rounded, templateUnit, documentUnit) + heelExtension
}

/** Build a complete guitar report from the model payload. */
export function buildGuitarReport(payload: ModelPayload): GuitarReport {
  const val = (name: string) => extractParamValue(payload, name)

  const scaleBass = val("ScaleLengthBass") ?? 25.5
  const scaleTreble = val("ScaleLengthTreb") ?? scaleBass
  const fretCount = val("FretCount") ?? 24
  const stringCount = val("StringCount") ?? 6

  const isMultiScale = Math.abs(scaleBass - scaleTreble) > 0.001

  // NutSpacing is a formula in the template, so it is not sent to the palette.
  // This is the same formula.
  const nutSlotSpacing = val("NutSlotSpacing")
  const nutSpacing = nutSlotSpacing != null ? nutSlotSpacing * (stringCount - 1) : null

  // Build string list
  const strings: StringInfo[] = []
  for (let i = 1; i <= stringCount; i++) {
    const gauge = val(`StringGauge${i}`) ?? 0
    strings.push({ number: i, gauge })
  }

  const fretPositions = computeFretPositions(scaleBass, scaleTreble, fretCount)
  const lastFretBass = scaleBass * (1 - 1 / Math.pow(2, fretCount / 12))
  const lastFretTreble = scaleTreble * (1 - 1 / Math.pow(2, fretCount / 12))
  const heelExtension = val("HeelExtension")
  const documentUnit = payload.documentUnit ?? "in"

  return {
    scaleLengthBass: scaleBass,
    scaleLengthTreble: scaleTreble,
    isMultiScale,
    fretCount,
    fretPositions,
    stringCount,
    strings,
    stringAction: val("StringAction") ?? 0,
    nutSpacing,
    nutSlotSpacing,
    guitarLength: val("GuitarLength"),
    guitarWidth: val("GuitarWidth"),
    guitarThickness: val("GuitarHeight"),
    bodyLength: val("BodyLength"),
    bodyWidth: val("BodyWidth"),
    bodyThickness: val("BodyHeight"),
    neckThickness1st: val("FretThickness1"),
    neckThickness12th: val("FretThickness12"),
    headstockLength: val("HeadstockLength"),
    headstockWidth: val("HeadstockWidth"),
    headstockThickness: val("HeadstockHeight"),
    neutralFret: val("NeutralFret"),
    scaleDifference: Math.abs(scaleBass - scaleTreble),
    lastFretBass,
    lastFretTreble,
    heelEndBass: heelEnd(lastFretBass, heelExtension, documentUnit),
    heelEndTreble: heelEnd(lastFretTreble, heelExtension, documentUnit),
  }
}
