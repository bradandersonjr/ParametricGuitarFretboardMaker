import { extractParamValue } from "@/lib/guitar-math"
import type { ModelPayload } from "@/types"

// The template never uses Nut Length. The width at the nut is the spread of the
// outer strings plus a margin on each side, so Nut Length is worked out from
// that, and typing one sets the slot spacing that gives it.

const INPUTS = ["NutSlotSpacing", "StringCount", "MarginNut"]

type Values = Record<string, string>

export function isNutLengthInput(name: string): boolean {
  return INPUTS.includes(name)
}

/** The width at the nut for a slot spacing, or null while a value is missing. */
export function nutLengthFor(slotSpacing: number, values: Values): number | null {
  const length = slotSpacing * (parseFloat(values.StringCount) - 1) + 2 * parseFloat(values.MarginNut)
  return Number.isFinite(length) ? Number(length.toFixed(4)) : null
}

/** Update Nut Length after a value it depends on has changed. */
export function withNutLength(values: Values): Values {
  const length = nutLengthFor(parseFloat(values.NutSlotSpacing), values)
  return length === null ? values : { ...values, NutLength: String(length) }
}

/** Update the slot spacing after Nut Length was typed.
 *
 * A length too short for its margins gives 0, which is out of range, so it is
 * reported instead of quietly keeping the old spacing. */
export function withSlotSpacing(values: Values): Values {
  const spacing = (parseFloat(values.NutLength) - 2 * parseFloat(values.MarginNut)) / (parseFloat(values.StringCount) - 1)
  return Number.isFinite(spacing)
    ? { ...values, NutSlotSpacing: String(Number(Math.max(0, spacing).toFixed(6))) }
    : values
}

/** Replace the stored Nut Length with the real one, for every page to use.
 *
 * Designs made before the two were linked hold a length nothing ever used. */
export function withRealNutLength(payload: ModelPayload): ModelPayload {
  const linked = payload.groups.some((g) => g.parameters.some((p) => p.name === "NutLength" && p.derivedExpression))
  if (!linked) return payload

  const values = Object.fromEntries(INPUTS.map((name) => [name, String(extractParamValue(payload, name))]))
  const length = nutLengthFor(parseFloat(values.NutSlotSpacing), values)
  if (length === null) return payload

  return {
    ...payload,
    groups: payload.groups.map((group) => ({
      ...group,
      parameters: group.parameters.map((param) => param.name !== "NutLength" ? param : {
        ...param,
        expression: `${length} ${param.unit ?? ""}`.trim(),
        value: null,
        // Its limits follow from those of the slot spacing.
        min: undefined, max: undefined, minMetric: undefined, maxMetric: undefined,
      }),
    })),
  }
}
