/** Page identifiers for sidebar navigation */
export type PageId = "parameters" | "templates" | "reports" | "changelog" | "share" | "help" | "community" | "support" | "about"

/** Matches the payload shape from parameter_bridge.build_ui_payload() */

export interface Parameter {
  name: string
  label: string
  unitKind: string
  controlType: string
  default: string
  defaultMetric?: string
  min?: number
  max?: number
  minMetric?: number
  maxMetric?: number
  step?: number
  stepMetric?: number
  description: string
  expression?: string
  value?: number | null
  unit?: string
  group?: string    // set on extra params that have a pgfm-group tag
  tooltip?: string | null      // a tip shown next to the name
  changesModel?: boolean       // false when nothing in the design uses it
  derivedExpression?: string   // set on Nut Length when it follows Nut Slot Spacing
}

export interface ParameterGroup {
  id: string
  label: string
  order: number
  parameters: Parameter[]
}

/** Radii saved in the design from before a mode change, in document units */
export interface RememberedRadii {
  compound?: { nut: number; heel: number }
  straightNut?: number
}

export interface ModelPayload {
  schemaVersion: string
  templateVersion: string
  groups: ParameterGroup[]
  missing: string[]
  extra: string[]
  extraParams?: Parameter[]
  mode?: "initial" | "live" | "template" | "imported"
  fingerprint?: string
  hasFingerprint?: boolean
  documentUnit?: string
  rememberedRadii?: RememberedRadii
  /** See lib/string-type.ts. Missing for a design or template from before it could be picked. */
  stringType?: string
  /** Sent with a live design only */
  optionStates?: OptionStates
  /** Added in the palette, for the drawings. Without it they show the template's options. */
  board?: BoardOptions
}

export interface GuitarTemplate {
  id: string
  name: string
  description: string
  createdAt: string
  schemaVersion: string
  readonly: boolean
  stringType?: string
  parameters: Record<string, string>
}

export interface TemplateListPayload {
  presets: GuitarTemplate[]
  userTemplates: GuitarTemplate[]
}

/** A new parameter staged locally before being applied to Fusion */
export interface PendingParam {
  id: string           // local UUID for React key, never sent to backend
  name: string         // Fusion parameter name (e.g. "MyPickupDepth")
  value: string        // numeric string e.g. "12.5"
  unitKind: "length" | "angle" | "unitless"
  groupId: string      // which schema group it belongs to visually
  description: string  // optional Fusion comment
}

/** Suppression state of a single timeline group */
export interface GroupState {
  name: string
  suppressed: boolean
}

/** What the Options panel controls, as the design has it */
export interface OptionStates {
  groups: GroupState[]
  /** State index by button id. One that could not be read is left out. */
  options: Record<string, number>
  /** The settings that a button changes, in centimeters */
  values: Record<string, number>
}

/** What the options make of the fretboard, for drawing it */
export interface BoardOptions {
  fretSlots: boolean
  nutSlot: boolean
  markers: boolean
  heelFillet: boolean
  offsetMarkers: boolean
  /** Moves the nut back to make room */
  zeroFret: boolean
  /** Separate from the above, because the Fret Slot Cuts toggle also switches it */
  zeroFretSlot: boolean
  /** Settings that importing will replace, in document units */
  values?: Record<string, number>
}

/** Work Fusion is about to start. The palette freezes until it ends. */
export interface WorkStarted {
  id: number
  title: string
  detail: string
  step: number
  total: number
}

/** ok is false if anything asked for was not done */
export interface WorkFinished {
  ok: boolean
  seconds: number
}

/** What an apply did, including anything that went wrong */
export interface ApplyResult {
  updated: number
  created: number
  errors: string[]
  /** Present only when there are errors */
  report?: ReportContext
}

/** What Python knows about a failed apply, for a problem report */
export interface ReportContext {
  fusion: string
  system: string
  units: string
  sent: string[]
  trace: string
}

/** Response from timeline operations */
export interface TimelineOperationResult {
  success: boolean
  message: string
  newState?: boolean
  itemsAffected?: number
}
