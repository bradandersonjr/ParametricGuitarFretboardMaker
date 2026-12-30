import { useMemo, type ReactNode } from "react"
import { BoardImage } from "@/components/board/BoardImage"
import { buildBoardPicture } from "@/lib/board-picture"
import type { ModelPayload } from "@/types"

/** The open design's fretboard above the text, or in the studio view fading out behind it. */
export function BoardBanner({ payload, children }: { payload: ModelPayload | null; children: ReactNode }) {
  const board = useMemo(() => payload && buildBoardPicture(payload), [payload])
  return (
    <div className="relative shrink-0 overflow-hidden border-b border-border bg-muted dark:bg-muted/70">
      {board && (
        <div
          aria-hidden
          className="flex items-center px-4 pt-5 wide:absolute wide:inset-y-0 wide:right-0 wide:w-[63%] wide:p-0 wide:[mask-image:linear-gradient(to_right,transparent_4%,black_60%)]"
        >
          <BoardImage board={board} maxHeight={230} atEnd className="min-w-0 flex-1 wide:mr-10" />
        </div>
      )}
      <div className="relative flex flex-col justify-center gap-3 px-5 py-5 wide:min-h-[270px] wide:max-w-[48%] wide:gap-4 wide:px-10 wide:py-8 fullwidth:max-w-[41%] ultrawide:max-w-[960px]">
        {children}
      </div>
    </div>
  )
}
