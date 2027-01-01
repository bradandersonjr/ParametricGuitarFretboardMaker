import { BoardSurface } from "@/components/board/BoardSurface"
import { useElementWidth } from "@/hooks/useElementWidth"
import type { BoardPicture } from "@/lib/board-picture"

/** Room for the shadow */
const MARGIN = 6

/** A picture of a fretboard in the chosen style, centered in its container, nut on the right as in Fusion's Top view. */
export function BoardImage({ board, span, atEnd, maxHeight = 200, className = "" }: {
  board: BoardPicture
  /** The length the whole width stands for, to draw several to the same scale */
  span?: number
  /** Keep the nut at the right edge instead of centering the board */
  atEnd?: boolean
  maxHeight?: number
  className?: string
}) {
  const [ref, width] = useElementWidth<HTMLDivElement>()
  const { shape, strings, crownWidth } = board
  const xs = shape.outline.map((p) => p.x)
  const ys = shape.outline.map((p) => p.y)
  const maxX = Math.max(...xs)
  const maxY = Math.max(...ys)
  const length = maxX - Math.min(...xs)
  const breadth = maxY - Math.min(...ys)
  const scale = Math.min((width - 2 * MARGIN) / (span ?? length), (maxHeight - 2 * MARGIN) / breadth)
  const left = atEnd ? width - MARGIN - length * scale : (width - length * scale) / 2

  return (
    <div ref={ref} className={className}>
      {width > 0 && (
        // Takes no room of its own, so the container can shrink again
        <div className="w-0">
          <svg
            width={width}
            height={breadth * scale + 2 * MARGIN}
            className="block"
            role="img"
            aria-label={`Fretboard from above: ${shape.fretCount} frets, ${shape.strings.length} strings`}
          >
            <BoardSurface
              shape={shape}
              strings={strings}
              crownWidth={crownWidth}
              scale={scale}
              toX={(x) => left + (maxX - x) * scale}
              toY={(y) => MARGIN + (maxY - y) * scale}
            />
          </svg>
        </div>
      )}
    </div>
  )
}
