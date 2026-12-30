import { convertLength, buildGuitarReport, extractParamValue, type GuitarReport } from "@/lib/guitar-math"
import { buildFretboardShape, type FretboardShape } from "@/lib/fretboard-shape"
import { isMetricUnit } from "@/lib/units"
import type { ModelPayload, Parameter } from "@/types"

/** A fretboard ready to be drawn as it would look when built. */
export interface BoardPicture {
  shape: FretboardShape
  report: GuitarReport
  /** The first is string 1, the thinnest */
  gauges: number[]
  crownWidth: number
  unit: string
}

const COUNTS = ["FretCount", "StringCount"]

/** The design a template or share string would give, worked out as Python does when it is loaded.
 *
 * `base` is any payload, for the settings and their defaults. */
export function payloadWith(base: ModelPayload, parameters: Record<string, unknown>): ModelPayload {
  const isMetric = isMetricUnit(base.documentUnit)
  const expressionFor = (param: Parameter): string => {
    const own = parameters[param.name]
    const value = isMetric && param.unitKind === "length"
      ? parameters[`${param.name}_metric`] || own || param.defaultMetric || param.default
      : own ?? param.default
    return String(value ?? "")
  }
  return {
    ...base,
    mode: "template",
    extraParams: [],
    groups: base.groups.map((group) => ({
      ...group,
      parameters: group.parameters.map((param) => {
        const expression = expressionFor(param)
        const value = parseFloat(expression)
        return { ...param, expression, value: Number.isFinite(value) ? value : null }
      }),
    })),
  }
}

/** Work out the picture, or null if the values don't make a fretboard.
 *
 * Templates and share strings can hold anything, so the counts are checked
 * before that many frets and strings are drawn. */
export function buildBoardPicture(payload: ModelPayload): BoardPicture | null {
  const settings = payload.groups.flatMap((group) => group.parameters)
  const countsAreUsable = COUNTS.every((name) => {
    const value = extractParamValue(payload, name)
    const max = settings.find((param) => param.name === name)?.max
    return value !== null && value >= 1 && value <= (max ?? 24)
  })
  if (!countsAreUsable) return null

  const shape = buildFretboardShape(payload)
  if (!shape) return null
  const report = buildGuitarReport(payload)
  const unit = payload.documentUnit ?? "in"
  return {
    shape,
    report,
    gauges: report.strings.map((string) => string.gauge),
    crownWidth: extractParamValue(payload, "FretCrownWidth") ?? convertLength(0.09, "in", unit),
    unit,
  }
}

/** A length as short as it can be without rounding it, up to `digits` decimals. */
function shortLength(value: number, digits: number): string {
  return String(Number(value.toFixed(digits)))
}

/** The scale length in a few characters, such as `25.5"` or `28–26.5"`. */
export function scaleText({ report, unit }: BoardPicture): string {
  const isMetric = isMetricUnit(unit)
  const text = (value: number) => shortLength(value, isMetric ? 1 : 2)
  const suffix = unit === "in" ? "″" : ` ${unit}`
  return report.isMultiScale
    ? `${text(report.scaleLengthBass)}–${text(report.scaleLengthTreble)}${suffix}`
    : `${text(report.scaleLengthBass)}${suffix}`
}
