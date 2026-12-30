/** Copy text to the clipboard, and return whether it worked.
 *
 * Uses execCommand, which is more reliable than navigator.clipboard in
 * Fusion's webview. */
export function copyText(text: string): boolean {
  const textArea = document.createElement("textarea")
  textArea.value = text
  textArea.style.position = "fixed"
  textArea.style.left = "-999999px"
  textArea.style.top = "-999999px"
  textArea.setAttribute("readonly", "")
  document.body.appendChild(textArea)

  try {
    textArea.focus()
    textArea.select()
    textArea.setSelectionRange(0, text.length)
    return document.execCommand("copy")
  } catch (error) {
    console.error("Copy error:", error)
    return false
  } finally {
    document.body.removeChild(textArea)
  }
}
