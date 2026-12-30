import { GITHUB_REPO } from "@/hooks/useVersionCheck"
import type { ReportContext } from "@/types"

declare const __APP_VERSION__: string

/** Windows refuses to open a longer address (its limit is 2083). */
const MAX_URL_LENGTH = 2000
const TITLE = "Some changes were not applied"

function issueUrl(body: string): string {
  return `https://github.com/${GITHUB_REPO}/issues/new?title=${encodeURIComponent(TITLE)}&body=${encodeURIComponent(body)}`
}

/** The address of a new GitHub issue with the details filled in.
 *
 * Opening it sends nothing: the user reads it, edits it and submits it, from
 * their own account. Most useful first, because a long report is cut off. */
export function problemReportUrl(errors: string[], context: ReportContext | undefined): string {
  const lines = [
    "**What were you doing?**", "", "", "",
    "**Errors**", ...errors.map((e) => `- ${e}`), "",
    "**Versions**",
    `- Fretboard Maker ${__APP_VERSION__}`,
  ]
  if (context) {
    lines.push(`- Fusion ${context.fusion}`, `- ${context.system}`, `- Units: ${context.units}`)
    if (context.sent.length > 0) lines.push("", "**Sent**", ...context.sent.map((s) => `- ${s}`))
    // Indented rather than fenced, so cutting it short cannot leave a fence open.
    if (context.trace) lines.push("", "**Trace**", "", ...context.trace.trimEnd().split("\n").map((l) => `    ${l}`))
  }

  // By code point: half of a surrogate pair cannot be encoded.
  let text = Array.from(lines.join("\n"))
  let url = issueUrl(text.join(""))
  while (url.length > MAX_URL_LENGTH) {
    text = text.slice(0, Math.floor(text.length * 0.95))
    url = issueUrl(`${text.join("")}\n\n(shortened)`)
  }
  return url
}
