import type { ReactNode } from "react"

/** A titled block of a page. */
export function Panel({ title, action, className = "", children }: {
  title?: ReactNode
  /** Shown at the end of the title's line */
  action?: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <section className={`rounded-xl border border-border bg-card/60 p-4 wide:p-5 ${className}`}>
      {title && (
        <div className="mb-2 flex min-h-7 items-center justify-between gap-3 wide:mb-3">
          <h2 className="text-sm font-bold font-heading wide:text-base">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

/** The darker surface that pictures of a fretboard lie on. */
export function Bench({ className = "", children }: { className?: string; children: ReactNode }) {
  return <div className={`rounded-lg bg-muted dark:bg-muted/70 ${className}`}>{children}</div>
}

/** A few figures in a row, each above its name. */
export function Figures({ items, className = "" }: { items: { label: string; value: string }[]; className?: string }) {
  return (
    <dl className={`flex flex-wrap gap-x-6 gap-y-3 wide:gap-x-10 ${className}`}>
      {items.map(({ label, value }) => (
        <div key={label} className="flex flex-col-reverse">
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="text-base font-bold font-heading leading-tight tabular-nums wide:text-xl">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
