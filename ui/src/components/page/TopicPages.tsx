import { useState, type ReactNode } from "react"
import { ChevronRight } from "lucide-react"
import { ScrollArea } from "@/components/ui/scroll-area"
import { useWidePalette } from "@/hooks/useWidePalette"

export interface Topic {
  title: string
  /** Shown after the title, such as a date */
  note?: string
  content: ReactNode
}

/** Topics to open from a list, which is beside them in the studio view. */
export function TopicPages({ topics, label }: { topics: Topic[]; label: string }) {
  const isWide = useWidePalette()
  const [selected, setSelected] = useState(0)

  if (!isWide) {
    return (
      <ScrollArea className="flex-1">
        <div className="space-y-2 p-4">
          {topics.map(({ title, note, content }, i) => (
            // Each opens on its own, so nothing above the one clicked moves
            <details key={title} open={i === 0} className="group rounded-xl border border-border bg-card/60 open:bg-card">
              <summary className="flex cursor-pointer list-none items-center gap-2 rounded-xl px-3 py-2.5 hover:bg-muted">
                <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90" />
                <h2 className="text-sm font-semibold font-heading">{title}</h2>
                {note && <span className="ml-auto text-xs text-muted-foreground">{note}</span>}
              </summary>
              <div className="px-4 pb-4 pt-1">{content}</div>
            </details>
          ))}
        </div>
      </ScrollArea>
    )
  }

  const topic = topics[selected]
  return (
    <div className="flex min-h-0 flex-1">
      <nav aria-label={label} className="w-64 shrink-0 space-y-1 overflow-y-auto border-r border-border bg-card/30 p-3 fullwidth:w-80 fullwidth:p-4">
        {topics.map(({ title, note }, i) => (
          <button
            key={title}
            aria-current={i === selected}
            onClick={() => setSelected(i)}
            className={`flex w-full items-baseline justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors ${i === selected ? "bg-primary font-semibold text-primary-foreground" : "hover:bg-muted"}`}
          >
            {title}
            {note && <span className={`text-xs ${i === selected ? "" : "text-muted-foreground"}`}>{note}</span>}
          </button>
        ))}
      </nav>
      {/* Starts each topic at its top */}
      <ScrollArea key={selected} className="min-w-0 flex-1">
        <article className="max-w-[1500px] px-10 py-8">
          <h2 className="mb-5 text-2xl font-bold font-heading">{topic.title}</h2>
          {topic.content}
        </article>
      </ScrollArea>
    </div>
  )
}
