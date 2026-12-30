import { extractParamValue } from "@/lib/guitar-math"
import { withRealNutLength } from "@/lib/nut-length"
import type { ModelPayload, Parameter } from "@/types"

/** A value that means the same in any design: a number with its unit, or another setting's name.
 *
 * Lengths from a template have no unit, and a formula can use parameters that
 * the design it is opened in doesn't have. */
function portableExpression(payload: ModelPayload, param: Parameter): string | undefined {
  const expression = param.expression?.trim()
  if (!expression) return expression

  const isSetting = payload.groups.some((group) => group.parameters.some((p) => p.name === expression))
  const hasUnit = /^[\d.]+\s*[a-z]+$/i.test(expression)
  if (isSetting || hasUnit) return expression

  const value = extractParamValue(payload, param.name)
  if (value === null) return expression
  const unit = param.unitKind === "length" ? payload.documentUnit ?? "in" : ""
  return `${Number(value.toFixed(6))} ${unit}`.trim()
}

/** The payload to save or share: what the Parameters page shows, applied or not.
 *
 * Fusion only sends what the design holds, so the plain payload would leave out
 * anything typed since the last Apply. */
export function withUnappliedValues(payload: ModelPayload, expressions: Record<string, string>): ModelPayload {
  const update = (param: Parameter): Parameter =>
    expressions[param.name] ? { ...param, expression: expressions[param.name] } : param

  const updated = withRealNutLength({
    ...payload,
    groups: payload.groups.map((group) => ({ ...group, parameters: group.parameters.map(update) })),
    extraParams: payload.extraParams?.map(update),
  })
  return {
    ...updated,
    groups: updated.groups.map((group) => ({
      ...group,
      parameters: group.parameters.map((param) => ({ ...param, expression: portableExpression(updated, param) })),
    })),
  }
}
