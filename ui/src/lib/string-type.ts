import { convertLength, extractParamValue } from "@/lib/guitar-math"
import type { ModelPayload } from "@/types"

// What the strings are made of. The model has no strings, so this only changes
// how they are drawn.

export const STRING_TYPES = [
  { value: "auto", label: "Auto", use: "from the gauges" },
  { value: "nickel", label: "Nickel", use: "electric, bass" },
  { value: "bronze", label: "Bronze", use: "acoustic" },
  { value: "nylon", label: "Nylon", use: "classical, ukulele" },
] as const

export type StringType = typeof STRING_TYPES[number]["value"]
export type StringFinish = "steel" | "silver" | "bronze" | "nylon"

export interface DrawnString {
  gauge: number
  finish: StringFinish
}

/** Plain steel strings are made up to about this thick, in inches */
const THICKEST_PLAIN = 0.02
/** A first string between these is nylon: steel ones are thinner, and those of a bass thicker */
const NYLON_FIRST = { over: 0.018, under: 0.04 }
/** The first string of a 6-string bass is as thick as nylon, but its scale is at least this long */
const SHORTEST_BASS_SCALE = 29

/** The type a design, template or share string holds. Those can be older than this, or edited by hand. */
export function readStringType(value: unknown): StringType {
  return STRING_TYPES.find((type) => type.value === value)?.value ?? "auto"
}

/** The type to draw, with Auto worked out from the gauges and the scale length.
 *
 * Acoustic and electric sets overlap, so Auto never picks bronze. */
export function shownStringType(payload: ModelPayload): Exclude<StringType, "auto"> {
  const type = readStringType(payload.stringType)
  if (type !== "auto") return type

  const inches = (name: string) => convertLength(extractParamValue(payload, name) ?? 0, payload.documentUnit ?? "in", "in")
  const first = inches("StringGauge1")
  const isNylon = first > NYLON_FIRST.over && first < NYLON_FIRST.under && inches("ScaleLengthTreb") < SHORTEST_BASS_SCALE
  return isNylon ? "nylon" : "nickel"
}

/** How to draw each string. The first is string 1, the thinnest. */
export function drawnStrings(payload: ModelPayload, count: number): DrawnString[] {
  const type = shownStringType(payload)
  const thickestPlain = convertLength(THICKEST_PLAIN, "in", payload.documentUnit ?? "in")

  return Array.from({ length: count }, (_, i) => {
    const gauge = extractParamValue(payload, `StringGauge${i + 1}`) ?? 0
    // A guitar has three plain nylon strings, which can be thicker than the
    // wound ones. A ukulele's are all plain.
    if (type === "nylon") return { gauge, finish: count >= 6 && i >= 3 ? "silver" : "nylon" }
    // Converting from metric can leave a plain string a hair over the limit
    if (gauge <= thickestPlain * 1.001) return { gauge, finish: "steel" }
    return { gauge, finish: type === "bronze" ? "bronze" : "silver" }
  })
}
