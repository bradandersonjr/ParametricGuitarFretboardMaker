import { createContext, useContext } from "react"

/** Fretboards drawn in wood and metal, or as flat shapes in the theme's colors. */
export type DrawingStyle = "detailed" | "plain"

export const DrawingStyleContext = createContext<{
  style: DrawingStyle
  setStyle: (style: DrawingStyle) => void
}>({ style: "detailed", setStyle: () => {} })

export const useDrawingStyle = () => useContext(DrawingStyleContext)

/** The board where it is cut through, as in the end view */
export const CUT_FILL: Record<DrawingStyle, string> = {
  detailed: "fill-[#d3b29c] dark:fill-[#6b4636]",
  plain: "fill-primary/40",
}
