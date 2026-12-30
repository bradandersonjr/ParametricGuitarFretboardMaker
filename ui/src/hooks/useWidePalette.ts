import { useSyncExternalStore } from "react"

// The same width as the "wide" variant in tailwind.config.js
const wide = window.matchMedia("(min-width: 800px)")

function subscribe(onChange: () => void) {
  wide.addEventListener("change", onChange)
  return () => wide.removeEventListener("change", onChange)
}

/** Whether the palette has room for the studio view, whichever size is chosen. */
export function useWidePalette(): boolean {
  return useSyncExternalStore(subscribe, () => wide.matches)
}
