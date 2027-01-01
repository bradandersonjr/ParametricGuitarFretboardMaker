import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { readStringType, STRING_TYPES, type StringType } from "@/lib/string-type"

const labelOf = (type: StringType) => STRING_TYPES.find(({ value }) => value === type)?.label

/** Chooses which strings the detailed drawings show. */
export function StringTypeSelect({ value, shown, isChanged, onChange }: {
  value: StringType
  /** What Auto comes down to for these values */
  shown: StringType
  /** Whether it differs from what the design has */
  isChanged: boolean
  onChange: (type: StringType) => void
}) {
  return (
    <div className="flex items-center gap-2">
      <label htmlFor="string-type" className="text-xs font-medium text-muted-foreground whitespace-nowrap">
        Strings:
      </label>
      <Select value={value} onValueChange={(type) => onChange(readStringType(type))}>
        <SelectTrigger
          id="string-type"
          title="Only changes how the strings are drawn, not the model"
          className={[
            "w-[140px] h-8 text-xs",
            isChanged ? "ring-2 ring-amber-400 focus:ring-2 focus:ring-amber-400" : "",
          ].join(" ")}
        >
          <SelectValue>{value === "auto" ? `Auto: ${labelOf(shown)}` : labelOf(value)}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {STRING_TYPES.map(({ value: type, label, use }) => (
            <SelectItem key={type} value={type}>
              {label} <span className="text-xs opacity-70">{use}</span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
