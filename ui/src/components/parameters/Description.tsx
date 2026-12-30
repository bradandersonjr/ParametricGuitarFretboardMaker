import { useRef, useState } from "react"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

const OPEN_DELAY_MS = 500

/** A setting's description on one line, or two in a narrow palette. If that
 * cuts it off, pointing at it shows the rest, never in the way of an input. */
export function Description({ text }: { text: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [open, setOpen] = useState(false)
  const isCutOff = () => {
    const line = ref.current
    return line !== null && (line.scrollHeight > line.clientHeight + 1 || line.scrollWidth > line.clientWidth)
  }

  return (
    <Tooltip disableHoverableContent delayDuration={OPEN_DELAY_MS} open={open} onOpenChange={(wanted) => setOpen(wanted && isCutOff())}>
      <TooltipTrigger asChild>
        <span ref={ref} className="line-clamp-2 break-words text-xs text-muted-foreground medium:line-clamp-1">{text}</span>
      </TooltipTrigger>
      <TooltipContent align="start" className="pointer-events-none max-w-80 data-[state=closed]:hidden">{text}</TooltipContent>
    </Tooltip>
  )
}
