export interface SharedDesign {
  /** The version of the add-in that made the string */
  version: string
  /** Missing from a string made before it could be picked */
  stringType?: string
  parameters: Record<string, string>
}

/** Read a share string (pgfm_v{version}_{base64}), or null if it isn't one. */
export function decodeShareString(text: string): SharedDesign | null {
  const trimmed = text.trim()
  const prefix = trimmed.match(/^pgfm_v([\d.]+)_/)
  if (!prefix) return null
  try {
    const { parameters, stringType } = JSON.parse(atob(trimmed.substring(prefix[0].length)))
    return parameters && typeof parameters === "object" ? { version: prefix[1], stringType, parameters } : null
  } catch {
    return null
  }
}
