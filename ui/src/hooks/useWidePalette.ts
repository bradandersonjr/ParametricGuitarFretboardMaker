import { useSyncExternalStore } from "react"

function watch(query: string) {
  const media = window.matchMedia(query)
  return {
    subscribe: (onChange: () => void) => {
      media.addEventListener("change", onChange)
      return () => media.removeEventListener("change", onChange)
    },
    matches: () => media.matches,
  }
}

// The same width as the "wide" variant in tailwind.config.js
const wide = watch("(min-width: 800px)")
// Leaves the studio view as much room beside the open sidebar
const wideWithSidebar = watch("(min-width: 960px)")

/** Whether the palette has room for the studio view, whichever size is chosen. */
export function useWidePalette(): boolean {
  return useSyncExternalStore(wide.subscribe, wide.matches)
}

/** Whether the palette has room for the studio view and the open sidebar. */
export function useRoomForSidebar(): boolean {
  return useSyncExternalStore(wideWithSidebar.subscribe, wideWithSidebar.matches)
}
