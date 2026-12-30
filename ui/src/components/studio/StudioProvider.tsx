import { useCallback, useMemo, useRef, useState, type ReactNode, type SyntheticEvent } from "react"
import { StudioContext, useStudio, type Studio } from "@/hooks/useStudio"

export function StudioProvider({ children }: { children: ReactNode }) {
  const [station, setStation] = useState(1)
  const [hoveredStation, setHoveredStation] = useState<number | null>(null)
  const [setting, setSetting] = useState<string | null>(null)

  const studio = useMemo((): Studio => ({
    station, setStation, hoveredStation, setHoveredStation, setting, setSetting,
  }), [station, hoveredStation, setting])

  return <StudioContext value={studio}>{children}</StudioContext>
}

const settingOf = (event: SyntheticEvent) =>
  (event.target as Element).closest("[data-setting]")?.getAttribute("data-setting") ?? null

/** Notes which setting in the list is being edited or pointed at.
 *
 * Whichever happened last counts. When the pointer leaves the list it is the
 * one being edited again. */
export function SettingWatcher({ children }: { children: ReactNode }) {
  const { setSetting } = useStudio()
  const editing = useRef<string | null>(null)
  const edit = useCallback((name: string | null) => {
    editing.current = name
    setSetting(name)
  }, [setSetting])

  return (
    <div
      className="contents"
      onFocus={(event) => edit(settingOf(event))}
      onBlur={() => edit(null)}
      onMouseOver={(event) => setSetting(settingOf(event) ?? editing.current)}
      onMouseLeave={() => setSetting(editing.current)}
    >
      {children}
    </div>
  )
}
