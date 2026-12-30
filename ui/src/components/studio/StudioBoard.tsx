import { Button } from "@/components/ui/button"
import { BoardDrawing } from "@/components/studio/BoardDrawing"
import { useElementWidth } from "@/hooks/useElementWidth"
import type { FretboardDrawing } from "@/hooks/useFretboardDrawing"
import { useStudio } from "@/hooks/useStudio"
import { PARTS, type PartId } from "@/lib/fretboard-parts"
import { isMetricUnit } from "@/lib/units"

const CHOICES: { id: PartId | null; label: string }[] = [{ id: null, label: "All" }, ...PARTS]

/** The large fretboard, with the settings of the part that is picked on it. */
export function StudioBoard({ drawing, problem, part, onPartChange, settingText, settingValue }: {
  drawing: FretboardDrawing | null
  /** Why the drawing doesn't show the values as they are, if it doesn't */
  problem: string | null
  part: PartId | null
  onPartChange: (part: PartId | null) => void
  /** A setting's name and value, as in the list */
  settingText: (name: string) => string
  settingValue: (name: string) => number | null
}) {
  const [ref, width] = useElementWidth<HTMLDivElement>()
  const { station, setStation, hoveredStation } = useStudio()
  const heelStation = drawing ? drawing.shape.across.length : 0
  const shownStation = Math.min(hoveredStation ?? station, heelStation)

  function describe(at: number): string {
    if (!drawing) return ""
    const { shape, unit, fretPositions } = drawing
    const size = (value: number) => `${value.toFixed(isMetricUnit(unit) ? 2 : 3)} ${unit}`
    if (at === 0) return `Nut: ${size(shape.nutWidth)} wide`
    if (at === heelStation) return `Heel: ${size(shape.heelWidth)} wide, board ${size(shape.length)} long`
    const { distanceBass, distanceTreble } = fretPositions[at - 1]
    return Math.abs(distanceBass - distanceTreble) < 1e-6
      ? `Fret ${at}: ${size(distanceBass)} from the nut`
      : `Fret ${at}: ${size(distanceBass)} bass, ${size(distanceTreble)} treble`
  }

  return (
    <section className="shrink-0 border-b border-border px-4 pb-2 pt-1 short:sticky short:top-0 short:z-10 short:bg-background">
      <div ref={ref} className={problem ? "opacity-40" : ""}>
        {drawing && width > 0 && (
          <BoardDrawing
            drawing={drawing}
            width={width}
            part={part}
            onPick={(picked, at) => { onPartChange(picked); setStation(at) }}
            settingText={settingText}
            settingValue={settingValue}
          />
        )}
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <div role="group" aria-label="Settings to show" className="flex shrink-0 gap-1">
          {CHOICES.map(({ id, label }) => (
            <Button
              key={label}
              variant={part === id ? "default" : "ghost"}
              size="sm"
              className="h-7 px-2.5 text-xs"
              aria-pressed={part === id}
              onClick={() => onPartChange(id)}
            >
              {label}
            </Button>
          ))}
        </div>
        {problem ? (
          <span className="ml-auto">{problem}</span>
        ) : drawing && (
          <>
            <input
              type="range"
              aria-label="Fret"
              aria-valuetext={describe(Math.min(station, heelStation))}
              min={0}
              max={heelStation}
              // Runs the way the drawing does, with the nut on the right
              dir="rtl"
              value={Math.min(station, heelStation)}
              onChange={(event) => setStation(Number(event.target.value))}
              className="h-4 w-0 min-w-24 flex-1 accent-primary dark:[color-scheme:dark]"
            />
            <span className="shrink-0 text-right tabular-nums">{describe(shownStation)}</span>
          </>
        )}
      </div>
    </section>
  )
}
