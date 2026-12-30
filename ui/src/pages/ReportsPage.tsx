import { useState, useMemo } from "react"
import { PageHeader } from "@/components/page/PageHeader"
import { ReportView } from "@/components/ReportView"
import { copyText } from "@/lib/clipboard"
import { buildDesignReport, fretTableText, reportText } from "@/lib/design-report"
import { usePreferences } from "@/hooks/usePreferences"
import type { ModelPayload } from "@/types"
import { Check, Copy } from "lucide-react"

// ── Precision Slider ────────────────────────────────────────────────

function PrecisionSlider({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center gap-3 px-3 py-2 bg-muted/40 rounded-md">
      <label className="text-xs font-medium text-muted-foreground whitespace-nowrap">
        Precision:
      </label>
      <input
        type="range"
        min="3"
        max="9"
        step="1"
        value={value}
        onChange={(e) => onChange(parseInt(e.target.value))}
        className="min-w-0 flex-1 h-1.5 bg-muted rounded-full accent-primary cursor-pointer"
      />
      <span className="text-xs font-medium tabular-nums w-6 text-right">{value}</span>
    </div>
  )
}

// ── Copying ────────────────────────────────────────────────────────

function CopyButton({ label, text }: { label: string; text: () => string }) {
  const [copied, setCopied] = useState(false)

  return (
    <button
      onClick={() => {
        if (!copyText(text())) return
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      }}
      className="flex shrink-0 items-center gap-1 whitespace-nowrap px-1.5 py-0.5 rounded hover:bg-muted transition-colors text-muted-foreground hover:text-foreground text-[11px] font-medium wide:gap-1.5 wide:px-2 wide:py-1 wide:text-sm"
    >
      {copied ? <Check size={11} /> : <Copy size={11} />}
      {copied ? "Copied" : label}
    </button>
  )
}

// ── Reports page ───────────────────────────────────────────────────

export function ReportsPage({ payload }: { payload: ModelPayload | null }) {
  const [prefs, updatePrefs] = usePreferences()
  const precision = prefs.reportsPrecision
  const report = useMemo(() => (payload ? buildDesignReport(payload) : null), [payload])

  const setPrecision = (value: number) => {
    updatePrefs({ reportsPrecision: value })
  }

  if (!report) {
    return (
      <div className="flex flex-col flex-1 items-center justify-center px-4">
        <p className="text-sm text-muted-foreground">Loading report data...</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <PageHeader
        title="Reports"
        description="Computed from the values on the Parameters page, including changes you haven't applied yet."
        hasDrawings
      >
        <div className="mt-3 flex basis-full items-center gap-2 wide:mt-0 wide:w-80 wide:shrink-0 wide:basis-auto min-[1100px]:w-96">
          <div className="min-w-0 flex-1"><PrecisionSlider value={precision} onChange={setPrecision} /></div>
          <CopyButton label="Copy report" text={() => reportText(report, precision)} />
        </div>
      </PageHeader>

      <ReportView
        report={report}
        precision={precision}
        copyButton={<CopyButton label="Copy table" text={() => fretTableText(report, precision)} />}
      />
    </div>
  )
}
