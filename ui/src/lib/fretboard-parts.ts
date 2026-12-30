/** The parts of the fretboard that can be picked in the studio view. */
export type PartId = "strings" | "nut" | "frets" | "markers" | "board" | "heel"

export const PARTS: { id: PartId; label: string; settings: string[] }[] = [
  {
    id: "strings",
    label: "Strings",
    settings: [
      "StringCount", "ScaleLengthBass", "ScaleLengthTreb", "NeutralFret", "NutSlotSpacing", "SaddleSpacing",
      ...Array.from({ length: 8 }, (_, i) => `StringGauge${i + 1}`), "StringAction",
    ],
  },
  {
    id: "nut",
    label: "Nut",
    settings: [
      "NutLength", "NutSlotSpacing", "MarginNut", "NutRadius", "NutWidth", "NutHeight", "NutDepth", "BlindNut",
      "FretboardExtension",
    ],
  },
  {
    id: "frets",
    label: "Frets",
    settings: [
      "FretCount", "ScaleLengthBass", "ScaleLengthTreb", "NeutralFret", "TangWidth", "TangDepth",
      "FretCrownWidth", "FretCrownHeight", "BlindFret",
    ],
  },
  {
    id: "markers",
    label: "Markers",
    settings: ["FretMarkerDiaTop", "FretMarkerDiaSide", "FretMarkerDepth", "FretMarkerOctaveSpacing"],
  },
  {
    id: "board",
    label: "Board",
    settings: [
      "FretboardThickness", "NutRadius", "HeelRadius", "MarginNut", "MarginHeel", "FretboardExtension",
      "HeelExtension", "BindingInset",
    ],
  },
  {
    id: "heel",
    label: "Heel",
    settings: ["HeelExtension", "HeelRadius", "HeelCurveRadius", "HeelFillet", "MarginHeel", "SaddleSpacing"],
  },
]

/** The settings listed for a part. With a straight radius the heel uses the nut's. */
export function settingsOf(part: PartId, radiusMode: "compound" | "straight" | "flat"): Set<string> {
  const settings = PARTS.find(({ id }) => id === part)?.settings ?? []
  return new Set(part === "heel" && radiusMode === "straight" ? [...settings, "NutRadius"] : settings)
}
