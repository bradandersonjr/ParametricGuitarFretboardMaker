import { useMemo, useState } from "react"
import { ChevronDown, ChevronRight } from "lucide-react"
import { BoardImage } from "@/components/board/BoardImage"
import { DrawingStyleControl } from "@/components/board/DrawingStyleControl"
import { buildBoardPicture, type BoardPicture } from "@/lib/board-picture"
import { isMetricUnit } from "@/lib/units"
import type { ModelPayload } from "@/types"

const NO_SHAPE = "These values don't make a fretboard"

/** A drawing of the fretboard that follows the values as they are typed. */
export function FretboardPreview({
  payload,
  hasInvalidValue,
  open,
  onOpenChange,
}: {
  /** The payload plus the values not applied yet */
  payload: ModelPayload
  /** True while a setting the drawing uses is out of range, such as half-typed */
  hasInvalidValue: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const board = useMemo(
    () => (open && !hasInvalidValue ? buildBoardPicture(payload) : null),
    [payload, hasInvalidValue, open],
  )
  // Kept so the drawing doesn't jump or vanish while a value is being typed
  const [lastBoard, setLastBoard] = useState<BoardPicture | null>(null)
  if (board && board !== lastBoard) setLastBoard(board)
  const shown = board ?? lastBoard

  const unit = payload.documentUnit ?? "in"
  const size = (value: number) => `${value.toFixed(isMetricUnit(unit) ? 1 : 3)} ${unit}`

  return (
    <section className="shrink-0 border-b border-border px-4 py-2 short:sticky short:top-0 short:z-10 short:bg-background">
      <div className="flex items-center justify-between">
        <button
          className="flex items-center gap-1.5 text-xs font-semibold font-heading"
          aria-expanded={open}
          onClick={() => onOpenChange(!open)}
        >
          {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          Preview
        </button>
        {open && <DrawingStyleControl />}
      </div>
      {open && shown && (
        <div className="pt-2">
          <BoardImage board={shown} maxHeight={150} className={board ? "" : "opacity-40"} />
          <div className="mt-1.5 flex justify-between gap-3 text-xs text-muted-foreground tabular-nums">
            {board ? (
              <>
                <span>Heel {size(board.shape.heelWidth)}</span>
                <span>Length {size(board.shape.length)}</span>
                <span>Nut {size(board.shape.nutWidth)}</span>
              </>
            ) : (
              <span>{hasInvalidValue ? "Updates when all values are in range" : NO_SHAPE}</span>
            )}
          </div>
        </div>
      )}
      {open && !shown && (
        <p className="pt-1 text-xs text-muted-foreground">{NO_SHAPE}</p>
      )}
    </section>
  )
}
