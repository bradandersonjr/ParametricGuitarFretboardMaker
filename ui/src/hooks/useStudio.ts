import { createContext, useContext } from "react"

/** What is picked and pointed at in the studio view.
 *
 * Kept out of the Parameters page, which would otherwise render every setting
 * again each time the pointer crosses a fret. */
export interface Studio {
  /** Where the end view cuts the board: 0 is the nut, then the frets, then the heel */
  station: number
  setStation: (station: number) => void
  /** The one under the pointer, which is shown until the pointer leaves */
  hoveredStation: number | null
  setHoveredStation: (station: number | null) => void
  /** The setting being edited or pointed at */
  setting: string | null
  setSetting: (setting: string | null) => void
}

export const StudioContext = createContext<Studio | null>(null)

export function useStudio(): Studio {
  const studio = useContext(StudioContext)
  if (!studio) throw new Error("useStudio needs a StudioProvider")
  return studio
}
