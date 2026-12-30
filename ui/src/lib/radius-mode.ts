import type { RememberedRadii } from "@/types"

export type RadiusMode = "compound" | "straight" | "flat"

export interface Radii {
  nut: string
  heel: string
}

/** Radii typed or shown since the palette opened, newer than what the design has saved. */
export interface RadiusSession {
  compound: Radii | null
  straightNut: string | null
}

export const EMPTY_RADIUS_SESSION: RadiusSession = { compound: null, straightNut: null }

/** Note the radii on screen before leaving a mode, so coming back restores them. */
export function noteRadii(session: RadiusSession, leaving: RadiusMode, shown: Radii): RadiusSession {
  if (leaving === "compound") return { ...session, compound: shown }
  if (leaving === "straight") return { ...session, straightNut: shown.nut }
  return session
}

/** The radii to show on entering a mode, or null to leave them as they are.
 *
 * A flat design holds 10000 in for both radii, which is out of range in the
 * other modes and blocks Apply. So leaving flat always yields usable radii:
 * from this session, else saved in the design, else the defaults. */
export function radiiOnEntering(
  mode: RadiusMode,
  leaving: RadiusMode,
  shown: Radii,
  session: RadiusSession,
  remembered: RememberedRadii | undefined,
  defaults: Radii,
): Radii | null {
  if (mode === leaving || mode === "flat") return null

  const saved = remembered?.compound
  const compound = session.compound
    ?? (saved ? { nut: String(saved.nut), heel: String(saved.heel) } : null)

  if (mode === "straight") {
    if (leaving === "compound") return null
    const nut = session.straightNut ?? remembered?.straightNut?.toString() ?? compound?.nut ?? defaults.nut
    return { nut, heel: nut }
  }

  if (compound) return compound
  const straightNut = leaving === "straight"
    ? shown.nut
    : session.straightNut ?? remembered?.straightNut?.toString()
  return straightNut ? { nut: straightNut, heel: straightNut } : defaults
}
