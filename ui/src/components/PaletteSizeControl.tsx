import { useEffect, useRef, useState } from "react"
import { SegmentedControl, type Segment } from "@/components/SegmentedControl"
import { onPythonMessage, sendToPython } from "@/lib/fusion-bridge"

type PaletteMode = "compact" | "full" | "studio"

/** Fusion's window, with the part of it the palette takes filled in. */
function WindowIcon({ palette }: { palette: { x: number; y: number; width: number; height: number } }) {
  return (
    <svg width={18} height={14} viewBox="0 0 18 14" aria-hidden className="shrink-0">
      <rect x={0.75} y={0.75} width={16.5} height={12.5} rx={2} fill="none" stroke="currentColor" strokeWidth={1.25} opacity={0.6} />
      <rect {...palette} rx={0.75} fill="currentColor" />
    </svg>
  )
}

const SIZES: Segment<PaletteMode>[] = [
  {
    value: "compact",
    label: "Compact",
    hint: "A small palette that leaves the model in view",
    icon: <WindowIcon palette={{ x: 2.5, y: 2.5, width: 4.5, height: 5.5 }} />,
  },
  {
    value: "full",
    label: "Full",
    hint: "A tall palette with room for more settings",
    icon: <WindowIcon palette={{ x: 2.5, y: 2.5, width: 6.5, height: 9 }} />,
  },
  {
    value: "studio",
    label: "Studio",
    hint: "The full width of Fusion, with a large fretboard. Hides the browser and ViewCube.",
    icon: <WindowIcon palette={{ x: 2.5, y: 2.5, width: 13, height: 6.5 }} />,
  },
]

/** Longer than Fusion should need to resize the palette. */
const RESIZE_CHECK_MS = 1500
/** Longer than Python should need to answer a click. */
const ANSWER_MS = 3000
/** Wait for dragging to pause before the new size is saved. */
const RESIZE_SETTLE_MS = 500

const windowSize = () => `${window.innerWidth}x${window.innerHeight}`

/** Switches the palette between its compact, full and studio sizes. */
export function PaletteSizeControl() {
  // Unknown until Python says, which it never does outside Fusion
  const [mode, setMode] = useState<PaletteMode | null>(null)
  // Shown as chosen from the click until Python answers
  const [asked, setAsked] = useState<PaletteMode | null>(null)
  const [stuck, setStuck] = useState(false)
  // Set by a click, to see whether Fusion then changes the size
  const switching = useRef<{ from: PaletteMode; size: string } | null>(null)

  useEffect(() => {
    let settle: number | undefined
    let check: number | undefined

    const handleResize = () => {
      setStuck(false)
      clearTimeout(settle)
      settle = window.setTimeout(() => sendToPython("PALETTE_RESIZED"), RESIZE_SETTLE_MS)
    }

    const unsubscribe = onPythonMessage("PALETTE_SIZE", (data) => {
      const update = JSON.parse(data) as { mode: PaletteMode; resizes: boolean }
      setMode(update.mode)
      setAsked(null)

      const started = switching.current
      switching.current = null
      clearTimeout(check)
      if (!started || !update.resizes) return
      check = window.setTimeout(() => {
        if (windowSize() !== started.size) return
        // A docked palette's size can be locked
        setStuck(true)
        sendToPython("RESIZE_PALETTE", { mode: started.from })
      }, RESIZE_CHECK_MS)
    })

    window.addEventListener("resize", handleResize)
    return () => {
      clearTimeout(settle)
      clearTimeout(check)
      window.removeEventListener("resize", handleResize)
      unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!asked) return
    const giveUp = setTimeout(() => setAsked(null), ANSWER_MS)
    return () => clearTimeout(giveUp)
  }, [asked])

  if (!mode) return null

  const switchTo = (next: PaletteMode) => {
    setStuck(false)
    setAsked(next)
    switching.current = { from: mode, size: windowSize() }
    sendToPython("RESIZE_PALETTE", { mode: next, screen: [window.screen.availWidth, window.screen.availHeight] })
  }

  return (
    <div className="relative shrink-0">
      <SegmentedControl label="Palette size" segments={SIZES} value={asked ?? mode} onChange={switchTo} />
      {stuck && (
        <div
          role="status"
          className="absolute right-0 top-full z-[60] mt-1 w-60 rounded-md border border-border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md"
        >
          Fusion didn't change the size. Undock the palette by dragging its title bar, then try again.
        </div>
      )}
    </div>
  )
}
