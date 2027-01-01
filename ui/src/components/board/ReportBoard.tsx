import { BoardSurface } from "@/components/board/BoardSurface"
import { useDrawingStyle } from "@/hooks/useDrawingStyle"
import { useElementWidth } from "@/hooks/useElementWidth"
import type { BoardPicture } from "@/lib/board-picture"
import { MARKED_FRETS, type Point } from "@/lib/fretboard-shape"

const MARGIN = 8
/** Room below the board for the fret numbers */
const NUMBER_ROOM = 26
const MAX_HEIGHT = 165
/** Numbers closer than this would run into each other */
const MIN_NUMBER_DISTANCE = 19

/** The fretboard above the fret table. Pointing at a fret picks it out in both. */
export function ReportBoard({ board, fret: picked, onFretChange }: {
  board: BoardPicture
  fret: number | null
  onFretChange: (fret: number | null) => void
}) {
  const [ref, width] = useElementWidth<HTMLDivElement>()
  const { style } = useDrawingStyle()
  const pickedFill = style === "plain" ? "fill-sky-500/40 dark:fill-sky-400/40" : "fill-sky-400/45"
  const { shape, strings, crownWidth } = board
  const xs = shape.outline.map((p) => p.x)
  const ys = shape.outline.map((p) => p.y)
  const maxX = Math.max(...xs)
  const maxY = Math.max(...ys)
  const length = maxX - Math.min(...xs)
  const breadth = maxY - Math.min(...ys)
  const scale = Math.min((width - 2 * MARGIN) / length, MAX_HEIGHT / breadth)
  const left = (width - length * scale) / 2
  const bottom = MARGIN + breadth * scale
  const toX = (x: number) => left + (maxX - x) * scale
  const toY = (y: number) => MARGIN + (maxY - y) * scale
  const closed = (points: Point[]) => `M${points.map((p) => `${toX(p.x).toFixed(2)} ${toY(p.y).toFixed(2)}`).join("L")}Z`

  // Where they don't all fit, the one pointed at comes first, then those with a marker
  const numbered = new Map<number, number>()
  // Listed even while their slots are switched off, as in the table
  const frets = Array.from({ length: shape.fretCount }, (_, i) => i + 1)
  const isMarked = (fret: number) => MARKED_FRETS.includes(fret)
  for (const fret of [...frets.filter((fret) => fret === picked), ...frets.filter(isMarked), ...frets.filter((fret) => !isMarked(fret))]) {
    const x = (toX(shape.across[fret - 1][1].x) + toX(shape.across[fret][1].x)) / 2
    if ([...numbered.values()].every((other) => Math.abs(other - x) >= MIN_NUMBER_DISTANCE)) numbered.set(fret, x)
  }

  return (
    <div ref={ref}>
      {width > 0 && (
        // Takes no room of its own, so the container can shrink again
        <div className="w-0">
          <svg
            width={width}
            height={bottom + NUMBER_ROOM}
            className="block select-none"
            role="img"
            aria-label={`Fretboard from above: ${shape.fretCount} frets, ${shape.strings.length} strings`}
            onMouseLeave={() => onFretChange(null)}
          >
            <BoardSurface shape={shape} strings={strings} crownWidth={crownWidth} scale={scale} toX={toX} toY={toY}>
              {frets.map((fret) => {
                const [before, at] = [shape.across[fret - 1], shape.across[fret]]
                return (
                  <path
                    key={fret}
                    d={closed([before[0], at[0], at[1], before[1]])}
                    className={picked === fret ? pickedFill : "fill-transparent"}
                    onMouseEnter={() => onFretChange(fret)}
                  />
                )
              })}
            </BoardSurface>
            {[...numbered].map(([fret, x]) => (
              <text
                key={fret}
                x={x}
                y={bottom + 18}
                textAnchor="middle"
                className={`pointer-events-none text-xs ${fret === picked || isMarked(fret) ? "fill-foreground font-bold" : "fill-muted-foreground"}`}
              >
                {fret}
              </text>
            ))}
          </svg>
        </div>
      )}
    </div>
  )
}
