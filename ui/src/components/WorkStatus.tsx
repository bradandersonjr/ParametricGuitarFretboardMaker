import { useEffect, useState } from "react"
import { Check, Hourglass } from "lucide-react"
import { addMessageHandler, sendToPython } from "@/lib/fusion-bridge"
import type { WorkFinished, WorkStarted } from "@/types"

/** Time for Fusion to put a drawn frame on screen before its thread is busy. */
const PRESENT_MS = 50
const FINISHED_NOTE_MS = 5000

/**
 * Says what Fusion is doing while it rebuilds the model.
 *
 * The palette cannot redraw during a rebuild, so there is no spinner and no
 * moving bar: script, CSS and worker animations all freeze. Python shows the
 * busy cursor instead, which the operating system draws.
 *
 * Python announces each piece of work, waits for WORK_SHOWN, and only then
 * starts it. Afterwards it sends WORK_CHECK, which can only be answered with a
 * newly drawn frame once Fusion has stopped being busy. Nothing here is
 * estimated: steps appear only when there are some.
 */
export function WorkStatus() {
  const [work, setWork] = useState<WorkStarted | null>(null)
  const [finished, setFinished] = useState<WorkFinished | null>(null)

  useEffect(() => {
    return addMessageHandler((action, dataJson) => {
      if (action === "WORK_STARTED") {
        setFinished(null)
        setWork(JSON.parse(dataJson))
      } else if (action === "WORK_CHECK") {
        requestAnimationFrame(() => requestAnimationFrame(() => sendToPython("WORK_CHECKED", {})))
      } else if (action === "WORK_FINISHED") {
        const result: WorkFinished = JSON.parse(dataJson)
        setWork(null)
        // A problem is reported where it belongs: the page or the drawer.
        setFinished(result.ok ? result : null)
      } else if (action === "PALETTE_RESHOWN") {
        setWork(null)
        setFinished(null)
      }
    })
  }, [])

  useEffect(() => {
    if (!work) return
    let timer: number | undefined
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        timer = window.setTimeout(() => sendToPython("WORK_SHOWN", { id: work.id }), PRESENT_MS)
      })
    })
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(timer)
    }
  }, [work])

  useEffect(() => {
    if (!finished) return
    const timer = window.setTimeout(() => setFinished(null), FINISHED_NOTE_MS)
    return () => window.clearTimeout(timer)
  }, [finished])

  if (work) {
    return (
      // pointer-events-auto: an open drawer turns them off for the whole page.
      <div className="fixed inset-0 z-[100] pointer-events-auto flex items-center justify-center bg-background/80 p-6">
        <div role="status" className="w-full max-w-sm rounded-lg border border-border bg-card text-card-foreground shadow-lg p-5 space-y-3">
          <div className="flex gap-3">
            <Hourglass size={18} className="shrink-0 text-primary" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-sm font-bold font-heading">{work.title}</p>
              {work.detail && <p className="text-xs text-muted-foreground mt-1 break-words">{work.detail}</p>}
            </div>
          </div>
          {work.total > 1 && (
            <div className="space-y-1.5">
              <div className="flex gap-1" aria-hidden="true">
                {Array.from({ length: work.total }, (_, i) => (
                  <div
                    key={i}
                    className={[
                      "h-1.5 flex-1 rounded-full",
                      i < work.step - 1 ? "bg-primary" : i === work.step - 1 ? "bg-primary/40" : "bg-muted",
                    ].join(" ")}
                  />
                ))}
              </div>
              <p className="text-xs text-muted-foreground tabular-nums">Step {work.step} of {work.total}</p>
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            Fusion and this panel do not respond while it works. This message closes once Fusion is finished and responding again.
          </p>
        </div>
      </div>
    )
  }

  if (finished) {
    return (
      <div className="fixed inset-x-0 bottom-16 z-[100] flex justify-center pointer-events-none">
        <p role="status" className="animate-in fade-in-0 slide-in-from-bottom-4 duration-300 motion-reduce:animate-none flex items-center gap-1.5 rounded-full border border-border bg-card text-card-foreground shadow-lg px-3 py-1.5 text-xs">
          <Check size={13} className="text-green-500 animate-in zoom-in-0 spin-in-90 duration-500 motion-reduce:animate-none" />
          Finished in {finished.seconds.toFixed(1)} s
        </p>
      </div>
    )
  }

  return null
}
