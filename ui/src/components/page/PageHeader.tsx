import type { ReactNode } from "react"
import { DrawingStyleControl } from "@/components/board/DrawingStyleControl"

/** A page's title and what it is for, on one larger line in the studio view. */
export function PageHeader({ title, description, hasDrawings, children }: {
  title: string
  description: string
  /** Whether the page has fretboards to choose the style of */
  hasDrawings?: boolean
  children?: ReactNode
}) {
  return (
    <header className="flex shrink-0 flex-wrap items-center border-b border-border px-4 py-3 wide:flex-nowrap wide:gap-5 wide:px-6">
      <h1 className="flex-1 text-sm font-bold tracking-tight font-heading wide:flex-none wide:text-xl">{title}</h1>
      {hasDrawings && <div className="wide:order-last"><DrawingStyleControl /></div>}
      <p className="mt-0.5 basis-full text-xs text-muted-foreground wide:mt-0 wide:flex-1 min-[1100px]:text-sm">{description}</p>
      {children}
    </header>
  )
}
