import type { ReactNode } from "react"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

export interface Segment<T extends string> {
  value: T
  label: string
  /** What choosing it does */
  hint: string
  icon?: ReactNode
}

/** Two or more choices side by side in one frame, with the current one filled in.
 *
 * In a narrow palette, choices with an icon don't show their names. */
export function SegmentedControl<T extends string>({ label, segments, value, onChange }: {
  label: string
  segments: Segment<T>[]
  value: T
  onChange: (value: T) => void
}) {
  return (
    <div role="group" aria-label={label} className="flex shrink-0 gap-0.5 rounded-lg border border-border bg-muted p-0.5">
      {segments.map((segment) => {
        const isChosen = segment.value === value
        return (
          <Tooltip key={segment.value}>
            <TooltipTrigger asChild>
              <button
                className={[
                  "flex h-6 items-center gap-1.5 rounded-md px-1.5 text-xs font-medium transition-colors min-[660px]:px-2",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isChosen
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                ].join(" ")}
                aria-label={segment.label}
                aria-pressed={isChosen}
                onClick={() => { if (!isChosen) onChange(segment.value) }}
              >
                {segment.icon}
                <span className={segment.icon ? "hidden min-[660px]:inline" : "px-0.5"}>{segment.label}</span>
              </button>
            </TooltipTrigger>
            <TooltipContent className="max-w-56">
              <p className="font-semibold">{segment.label}</p>
              <p>{segment.hint}</p>
            </TooltipContent>
          </Tooltip>
        )
      })}
    </div>
  )
}
