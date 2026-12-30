export interface SharedDesign {
  /** The version of the add-in that made the string */
  version: string
  parameters: Record<string, string>
}

/** Read a share string (pgfm_v{version}_{base64}), or null if it isn't one. */
export function decodeShareString(text: string): SharedDesign | null {
  const trimmed = text.trim()
  const prefix = trimmed.match(/^pgfm_v([\d.]+)_/)
  if (!prefix) return null
  try {
    const { parameters } = JSON.parse(atob(trimmed.substring(prefix[0].length)))
    return parameters && typeof parameters === "object" ? { version: prefix[1], parameters } : null
  } catch {
    return null
  }
}
