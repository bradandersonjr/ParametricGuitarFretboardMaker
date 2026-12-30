import type { ReactNode } from "react"
import { EndView } from "@/components/studio/EndView"
import { SlotView, type SlotKind } from "@/components/studio/SlotView"
import { useElementWidth } from "@/hooks/useElementWidth"
import type { FretboardDrawing } from "@/hooks/useFretboardDrawing"
import { useStudio } from "@/hooks/useStudio"
import type { PartId } from "@/lib/fretboard-parts"

const AT_NUT = ["NutLength", "NutSlotSpacing", "MarginNut", "NutRadius", "NutWidth", "NutHeight", "NutDepth", "BlindNut", "FretboardExtension"]
const AT_HEEL = ["HeelExtension", "HeelRadius", "HeelCurveRadius", "HeelFillet", "MarginHeel", "SaddleSpacing"]

const SLOT_SETTINGS: Record<SlotKind, string[]> = {
  nut: ["NutWidth", "NutHeight", "NutDepth", "BlindNut", "FretboardExtension"],
  fret: ["TangWidth", "TangDepth", "FretCrownWidth", "FretCrownHeight", "BlindFret"],
  marker: ["FretMarkerDiaTop", "FretMarkerDiaSide", "FretMarkerDepth"],
}
const SLOT_TITLES: Record<SlotKind, string> = { nut: "Nut slot", fret: "Fret slot", marker: "Fret marker" }
/** What switches them off in the Options panel */
const SLOT_OPTIONS: Record<SlotKind, string> = { nut: "Nut Slot", fret: "Fret Slot Cuts", marker: "Fret Markers" }

function View({ title, detail, children }: { title: string; detail: string; children: ReactNode }) {
  return (
    <figure>
      <figcaption className="mb-1 flex items-baseline justify-between gap-3 text-xs">
        <span className="font-semibold font-heading">{title}</span>
        <span className="text-muted-foreground">{detail}</span>
      </figcaption>
      {children}
    </figure>
  )
}

/** Both views fit beside each other from here, in pixels */
const SIDE_BY_SIDE_WIDTH = 600
const GAP = 32

/** The fretboard cut across, and one of its slots close up. */
export function StudioSections({ drawing, isCurrent, part }: {
  drawing: FretboardDrawing | null
  /** False while the values don't make a fretboard, so these show older ones */
  isCurrent: boolean
  part: PartId | null
}) {
  const [ref, width] = useElementWidth<HTMLDivElement>()
  return (
    <div ref={ref} className={`space-y-4 ${isCurrent ? "" : "opacity-40"}`}>
      {drawing && width > 0 && <Sections drawing={drawing} part={part} width={width} />}
    </div>
  )
}

function Sections({ drawing, part, width }: { drawing: FretboardDrawing; part: PartId | null; width: number }) {
  const { station, hoveredStation, setting } = useStudio()
  const { shape, profile, unit } = drawing
  if (!profile) {
    return <p className="text-xs text-muted-foreground">The radius is too tight for a board this wide and thin, so it can't be drawn from the end.</p>
  }

  const isSideBySide = width >= SIDE_BY_SIDE_WIDTH
  const viewWidth = isSideBySide ? (width - GAP) / 2 : width
  const heelStation = shape.across.length
  const settingStation = setting === null ? null : AT_NUT.includes(setting) ? 0 : AT_HEEL.includes(setting) ? heelStation : null
  const shown = Math.min(hoveredStation ?? settingStation ?? station, heelStation)

  const kinds = Object.keys(SLOT_SETTINGS) as SlotKind[]
  const slot = kinds.find((kind) => setting !== null && SLOT_SETTINGS[kind].includes(setting))
    ?? (part === "markers" ? "marker" : shown === 0 ? "nut" : "fret")
  const isCut = { nut: shape.nut, fret: shape.frets, marker: shape.markers }[slot].length > 0

  return (
    <>
      <div className={isSideBySide ? "grid grid-cols-2" : "space-y-4"} style={isSideBySide ? { columnGap: GAP } : undefined}>
      <View
        title={shown === 0 ? "End view at the nut" : shown === heelStation ? "End view at the heel" : `End view at fret ${shown}`}
        detail="from the heel"
      >
        <EndView shape={shape} profile={profile} unit={unit} station={shown} setting={setting} isPicked={part === "board"} width={viewWidth} />
      </View>
      <View title={SLOT_TITLES[slot]} detail="from the treble side">
        {isCut
          ? <SlotView kind={slot} shape={shape} profile={profile} unit={unit} station={shown} setting={setting} width={viewWidth} />
          : <p className="py-4 text-xs text-muted-foreground">Not cut, because {SLOT_OPTIONS[slot]} is off in the Options panel.</p>}
      </View>
      </div>
      <p className="text-[11px] text-muted-foreground">The strings and dashed parts are only drawn here, not in the model.</p>
    </>
  )
}
