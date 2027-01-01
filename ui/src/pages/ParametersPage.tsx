import { useEffect, useMemo, useState, useRef, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { addMessageHandler, openUrl, sendToPython } from "@/lib/fusion-bridge"
import { NO_CHOICES, countChoices, optionRequests, type OptionChoices } from "@/lib/fretboard-options"
import { SHAPE_SETTINGS } from "@/lib/fretboard-shape"
import { problemReportUrl } from "@/lib/problem-report"
import { isMetricUnit } from "@/lib/units"
import { convertLength, extractParamValue } from "@/lib/guitar-math"
import { isNutLengthInput, nutLengthFor, withNutLength, withSlotSpacing } from "@/lib/nut-length"
import { EMPTY_RADIUS_SESSION, noteRadii, radiiOnEntering, type RadiusSession } from "@/lib/radius-mode"
import type { ApplyResult, ModelPayload, OptionStates, ParameterGroup, PendingParam, ReportContext } from "@/types"
import { X, LayoutGrid, Search, Undo2, Redo2, RefreshCw, RotateCcw, Check, GripVertical, Bug } from "lucide-react"
import { Checkbox } from "@/components/ui/checkbox"
import { TooltipProvider } from "@/components/ui/tooltip"
import { HistoryPopover, IconTooltip } from "@/components/HistoryPopover"
import { OptionsPanel } from "@/components/OptionsPanel"
import { usePreferences } from "@/hooks/usePreferences"
import { useFretboardDrawing } from "@/hooks/useFretboardDrawing"
import { useWidePalette } from "@/hooks/useWidePalette"
import { settingsOf, type PartId } from "@/lib/fretboard-parts"
import { readStringType, shownStringType, type StringType } from "@/lib/string-type"
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  DragOverlay,
  type DragStartEvent,
} from "@dnd-kit/core"
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable"

// Extracted components
import { DrawingStyleControl } from "@/components/board/DrawingStyleControl"
import { FretboardPreview } from "@/components/FretboardPreview"
import { StringTypeSelect } from "@/components/StringTypeSelect"
import { StudioBoard } from "@/components/studio/StudioBoard"
import { SettingWatcher, StudioProvider } from "@/components/studio/StudioProvider"
import { StudioSections } from "@/components/studio/StudioSections"
import {
  expressionsEqual,
  isUnused,
  settingLabel,
  settingUnit,
  stripTrailingZeros,
  GroupSection,
  SortableGroupItem,
  CustomCategorySection,
  UncategorizedSection,
} from "@/components/parameters"

// ── Parameters page ────────────────────────────────────────────────

export function ParametersPage({
  payload,
  current,
  showImportSuccess,
  onDismissImportSuccess,
  onUnappliedValuesChange,
  optionStates,
  isChoosingOptions,
  optionChoices,
  onOptionChoicesChange,
  stringType,
  onStringTypeChange,
}: {
  payload: ModelPayload | null
  /** The payload plus the values not applied yet, which the preview draws */
  current: ModelPayload | null
  showImportSuccess?: boolean
  onDismissImportSuccess?: () => void
  /** Called with the expression of every value that differs from the payload */
  onUnappliedValuesChange?: (expressions: Record<string, string>) => void
  /** The options as the design has them, or null until it has reported them */
  optionStates: OptionStates | null
  /** Whether options are picked for an import, because there is no fretboard to change yet */
  isChoosingOptions: boolean
  optionChoices: OptionChoices
  onOptionChoicesChange: (choices: OptionChoices) => void
  /** Only changes the drawings, but is applied to the design to be saved in it */
  stringType: StringType
  /** Called with null to go back to what came with the payload */
  onStringTypeChange: (type: StringType | null) => void
}) {
  const [displayValues, setDisplayValues] = useState<Record<string, string>>({})
  const [searchQuery, setSearchQuery] = useState("")
  const [history, setHistory] = useState<{ name: string; oldVal: string; newVal: string }[]>([])
  const [historyIndex, setHistoryIndex] = useState(-1)
  const [dismissedWarnings, setDismissedWarnings] = useState<Set<string>>(new Set())
  const [originalExpressions, setOriginalExpressions] = useState<Record<string, string>>({})
  const [payloadValues, setPayloadValues] = useState<Record<string, string>>({})
  const [parameterMap, setParameterMap] = useState<Record<string, { unit: string; unitKind?: string; min?: number; max?: number; minMetric?: number; maxMetric?: number; step?: number; stepMetric?: number }>>({})
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({})
  const [scaleMode, setScaleMode] = useState<"single" | "multi">("single")
  const [originalScaleMode, setOriginalScaleMode] = useState<"single" | "multi">("single")
  const [radiusMode, setRadiusMode] = useState<"compound" | "straight" | "flat">("compound")
  const [originalRadiusMode, setOriginalRadiusMode] = useState<"compound" | "straight" | "flat">("compound")
  const [originalStringType, setOriginalStringType] = useState<StringType>("auto")
  const [baselineSet, setBaselineSet] = useState(false)
  const [editStartValues, setEditStartValues] = useState<Record<string, string>>({})
  const [showErrorFilter, setShowErrorFilter] = useState(false)
  const [applyErrors, setApplyErrors] = useState<string[]>([])
  const [reportContext, setReportContext] = useState<ReportContext | undefined>()
  const [pendingParams, setPendingParams] = useState<PendingParam[]>([])
  const [activeAddFormGroupId, setActiveAddFormGroupId] = useState<string | null>(null)
  const [activeAddFormCustomCategoryId, setActiveAddFormCustomCategoryId] = useState<string | null>(null)
  const [customCategories, setCustomCategories] = useState<{ id: string; label: string }[]>([])

  const previousModeRef = useRef<string | undefined>(undefined)
  const previousDocUnitRef = useRef<string | undefined>(undefined)
  const radiusSessionRef = useRef<RadiusSession>(EMPTY_RADIUS_SESSION)

  const isInitial = !payload?.hasFingerprint
  const documentUnit = payload?.documentUnit ?? "in"
  // Set while Nut Length follows Nut Slot Spacing
  const nutLengthExpression = payload?.groups.flatMap((g) => g.parameters).find((p) => p.name === "NutLength")?.derivedExpression

  // ── Group reordering via drag-and-drop ──────────────────────────
  const [prefs, updatePrefs] = usePreferences()
  const [activeGroupDragId, setActiveGroupDragId] = useState<string | null>(null)

  const dndSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const sortedGroups = useMemo(() => {
    if (!payload) return []
    const order = prefs.groupOrder
    if (!order) return payload.groups
    const map = new Map(payload.groups.map((g) => [g.id, g]))
    const ordered = order.filter((id) => map.has(id)).map((id) => map.get(id)!)
    payload.groups.forEach((g) => { if (!order.includes(g.id)) ordered.push(g) })
    return ordered
  }, [payload, prefs.groupOrder])

  const handleGroupDragStart = useCallback((event: DragStartEvent) => {
    setActiveGroupDragId(event.active.id as string)
  }, [])

  const handleGroupDragEnd = useCallback((event: DragEndEvent) => {
    setActiveGroupDragId(null)
    const { active, over } = event
    if (!over || active.id === over.id) return
    const oldIndex = sortedGroups.findIndex((g) => g.id === active.id)
    const newIndex = sortedGroups.findIndex((g) => g.id === over.id)
    if (oldIndex === -1 || newIndex === -1) return
    const newOrder = arrayMove(sortedGroups.map((g) => g.id), oldIndex, newIndex)
    updatePrefs({ groupOrder: newOrder })
  }, [sortedGroups, updatePrefs])

  // ── Studio view ─────────────────────────────────────────────────
  // Drawn by the page, because it is both above and beside the settings
  const isStudio = useWidePalette()
  const studio = useFretboardDrawing(isStudio ? current : null, validationErrors)
  const [pickedPart, setPickedPart] = useState<PartId | null>(null)
  // A search, and the list of errors, go through every setting
  const part = isStudio && searchQuery === "" && !showErrorFilter ? pickedPart : null
  const partFilter = useMemo(() => part && settingsOf(part, radiusMode), [part, radiusMode])

  function handlePartChange(picked: PartId | null) {
    setPickedPart(picked)
    setSearchQuery("")
    setShowErrorFilter(false)
  }

  function settingText(name: string): string {
    const param = payload?.groups.flatMap((g) => g.parameters).find((p) => p.name === name)
    if (!param) return ""
    return `${settingLabel(param, scaleMode, radiusMode)} ${displayValues[name] ?? ""} ${settingUnit(param, documentUnit)}`.trim()
  }

  const hasUnused = payload?.groups.some((g) => g.parameters.some(isUnused)) ?? false

  /** Props for a section that remembers whether it is collapsed */
  function sectionState(id: string) {
    const collapsed = prefs.collapsedGroups
    // Matches and errors must be visible, so they keep every section open, as
    // do the settings of a part picked in the studio view
    const heldOpen = searchQuery !== "" || showErrorFilter || part !== null
    return {
      open: heldOpen || !collapsed.includes(id),
      onOpenChange: (open: boolean) => {
        if (heldOpen) return
        updatePrefs({ collapsedGroups: open ? collapsed.filter((c) => c !== id) : [...collapsed, id] })
      },
    }
  }

  const activeGroupForOverlay = activeGroupDragId
    ? sortedGroups.find((g) => g.id === activeGroupDragId)
    : null

  const allParamNames = useMemo(() => {
    const names = new Set<string>()
    if (payload) {
      for (const group of payload.groups) {
        for (const param of group.parameters) names.add(param.name)
      }
      for (const param of payload.extraParams ?? []) names.add(param.name)
    }
    for (const p of pendingParams) names.add(p.name)
    return names
  }, [payload, pendingParams])

  // ── Apply errors ────────────────────────────────────────────────
  // Every result replaces the last one, so a successful apply clears the
  // banner. Reopening the palette can be for a different design, so nothing
  // noted about the last one may carry over.
  useEffect(() => {
    return addMessageHandler((action, dataJson) => {
      if (action === "PALETTE_RESHOWN") {
        setApplyErrors([])
        radiusSessionRef.current = EMPTY_RADIUS_SESSION
      } else if (action === "APPLY_RESULT") {
        try {
          const result: ApplyResult = JSON.parse(dataJson)
          setApplyErrors(result.errors ?? [])
          setReportContext(result.report)
        } catch (e) {
          console.error("[ParametersPage] apply result parse error:", e)
        }
      }
    })
  }, [])

  // ── Sync state from payload ─────────────────────────────────────
  useEffect(() => {
    if (!payload) return

    const baseline: Record<string, string> = {}
    const display: Record<string, string> = {}
    const paramMap: Record<string, { unit: string; unitKind?: string; min?: number; max?: number; minMetric?: number; maxMetric?: number; step?: number; stepMetric?: number }> = {}

    for (const group of payload.groups) {
      for (const param of group.parameters) {
        const isMetric = isMetricUnit(documentUnit) && param.unitKind === 'length'
        const defaultVal = isMetric && param.defaultMetric ? param.defaultMetric : param.default ?? ""
        const expr = param.expression ?? defaultVal ?? ""
        const isParamRef = /^[A-Za-z_][A-Za-z0-9_]*$/.test(expr)
        const literal = expr.match(/^([\d.]+)\s*([a-z]*)$/i)
        const inOtherUnit = param.unitKind === "length" && !!literal?.[2] && literal[2] !== documentUnit
        const numericMatch = inOtherUnit ? null : literal
        // Values in another unit, from a template or share string, are converted.
        // A formula typed in Fusion shows what it works out to.
        const computed = isParamRef || numericMatch ? null : extractParamValue(payload, param.name)
        const rawDisplayVal = isParamRef
          ? expr
          : numericMatch
            ? numericMatch[1]
            : computed !== null
              ? String(Number(computed.toFixed(6)))
              : (defaultVal?.match(/^([\d.]+)/)?.[1] ?? expr)

        const displayVal = isParamRef ? rawDisplayVal : stripTrailingZeros(rawDisplayVal)

        baseline[param.name] = displayVal
        display[param.name] = displayVal
        paramMap[param.name] = {
          unit: param.unit ?? "",
          unitKind: param.unitKind,
          min: param.min !== undefined ? param.min : undefined,
          max: param.max !== undefined ? param.max : undefined,
          minMetric: param.minMetric !== undefined ? param.minMetric : undefined,
          maxMetric: param.maxMetric !== undefined ? param.maxMetric : undefined,
          step: param.step !== undefined ? param.step : undefined,
          stepMetric: param.stepMetric !== undefined ? param.stepMetric : undefined,
        }
      }
    }

    if (payload.extraParams) {
      for (const param of payload.extraParams) {
        const expr = param.expression ?? param.default ?? ""
        const numericMatch = expr.match(/^([\d.]+)/)
        const rawDisplayVal = numericMatch
          ? numericMatch[1]
          : (param.default?.match(/^([\d.]+)/)?.[1] ?? expr)
        const displayVal = stripTrailingZeros(rawDisplayVal)
        baseline[param.name] = displayVal
        display[param.name] = displayVal
        paramMap[param.name] = { unit: param.unit ?? "" }
      }
    }

    if (pendingParams.length > 0) {
      const newlyCreated = new Set(payload.extra)
      setPendingParams((prev) => prev.filter((p) => !newlyCreated.has(p.name)))
    }

    for (const key of Object.keys(display)) {
      const val = display[key]
      if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(val) && display[val] !== undefined) {
        display[key] = display[val]
        baseline[key] = display[val]
      }
    }

    // Derive scale mode
    const trebExpr = (() => {
      for (const group of payload.groups) {
        for (const param of group.parameters) {
          if (param.name === "ScaleLengthTreb") return param.expression ?? ""
        }
      }
      return ""
    })()
    const isSingleByReference = /^[A-Za-z_][A-Za-z0-9_]*$/.test(trebExpr)

    const derivedScaleMode: "single" | "multi" = isSingleByReference
      ? "single"
      : (() => {
        const bass = parseFloat(display["ScaleLengthBass"] ?? "0")
        const treb = parseFloat(display["ScaleLengthTreb"] ?? "0")
        return Math.abs(bass - treb) > 0.001 ? "multi" : "single"
      })()

    setScaleMode(derivedScaleMode)

    // Derive radius mode
    const heelRadiusExpr = (() => {
      for (const group of payload.groups) {
        for (const param of group.parameters) {
          if (param.name === "HeelRadius") return param.expression ?? ""
        }
      }
      return ""
    })()
    const isRadiusReference = /^NutRadius$/i.test(heelRadiusExpr.trim())
    const flatValue = isMetricUnit(documentUnit) ? "254000" : "10000"
    const isFlat = display["NutRadius"] === flatValue && display["HeelRadius"] === flatValue

    const derivedRadiusMode: "compound" | "straight" | "flat" =
      isFlat ? "flat" :
        isRadiusReference ? "straight" :
          "compound"

    setRadiusMode(derivedRadiusMode)

    const modeChanged = payload?.mode !== previousModeRef.current
    const previousUnit = previousDocUnitRef.current
    const docUnitChanged = documentUnit !== previousUnit

    // Loaded values are compared with the design they go into. Taking them as
    // the baseline would make them look applied, so Apply would leave them out.
    const isLoaded = payload.mode === 'template' || payload.mode === 'imported'
    const shouldResetBaseline = !baselineSet || payload.mode === 'live' || ((docUnitChanged || modeChanged) && !isLoaded)

    if (shouldResetBaseline) {
      setOriginalExpressions(baseline)
      setOriginalScaleMode(derivedScaleMode)
      setOriginalRadiusMode(derivedRadiusMode)
      setOriginalStringType(readStringType(payload.stringType))
      setBaselineSet(true)
      // Only clear cache when baseline is compound (nothing to restore).
      // When baseline is flat/straight, keep the cache so switching back
      // to compound can still restore the pre-flat/pre-straight values.
      if (derivedRadiusMode === "compound") {
        radiusSessionRef.current = EMPTY_RADIUS_SESSION
      }
    } else if (docUnitChanged && previousUnit) {
      setOriginalExpressions((prev) => Object.fromEntries(
        Object.entries(prev).map(([name, value]) => {
          const isLength = paramMap[name]?.unitKind === "length" && value !== "" && !isNaN(Number(value))
          return [name, isLength ? String(Number(convertLength(Number(value), previousUnit, documentUnit).toFixed(6))) : value]
        })
      ))
    }
    // Radii and undo steps noted before the change are in the old unit
    if (docUnitChanged) radiusSessionRef.current = EMPTY_RADIUS_SESSION
    // Like the values, options go back to what the design has. A template or
    // share string says nothing about them, so loading one leaves them alone.
    if (!isLoaded) onOptionChoicesChange(NO_CHOICES)
    onStringTypeChange(null)
    previousDocUnitRef.current = documentUnit
    setParameterMap(paramMap)
    setDisplayValues(display)
    setPayloadValues(display)
    setEditStartValues({})
    setValidationErrors({})
    if (modeChanged || docUnitChanged) {
      setHistory([])
      setHistoryIndex(-1)
      previousModeRef.current = payload?.mode
    }
  }, [payload, documentUnit])

  // ── Follow the Options panel ───────────────────────────────────
  // Its Blind Frets and Heel Curve buttons change a setting in the design. The
  // rest of the payload stays the same, and so does anything typed since.
  useEffect(() => {
    if (isInitial || !optionStates) return
    const changed = Object.entries(optionStates.values).flatMap(([name, centimeters]): [string, string][] => {
      const value = Number(convertLength(centimeters, "cm", documentUnit).toFixed(6))
      const known = parseFloat(originalExpressions[name])
      return Math.abs(value - known) > 1e-5 ? [[name, String(value)]] : []
    })
    if (changed.length === 0) return
    const update = (prev: Record<string, string>) => ({ ...prev, ...Object.fromEntries(changed) })
    setOriginalExpressions(update)
    setDisplayValues(update)
    // Only when the states arrive, so a value typed since isn't replaced
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [optionStates])

  // ── Validation effect ──────────────────────────────────────────
  useEffect(() => {
    const newErrors: Record<string, string> = {}

    for (const [name, value] of Object.entries(displayValues)) {
      if (!value) continue

      if (radiusMode === "flat" && (name === "NutRadius" || name === "HeelRadius")) continue
      if (name === "HeelCurveRadius" && (value.includes("10000") || value.includes("254000"))) continue
      // Blind Frets sets it below 0 to switch it off, which can't be typed
      if (name === "BlindFret" && parseFloat(value) < 0) continue

      const limits = parameterMap[name]
      if (!limits) continue

      const numericMatch = value.match(/^-?\d*\.?\d+/)
      if (!numericMatch) continue

      const numValue = parseFloat(numericMatch[0])
      if (isNaN(numValue)) continue

      const isLengthInMm = limits.unitKind === 'length' && isMetricUnit(documentUnit)
      let minVal: number | null | undefined = isLengthInMm ? limits.minMetric : limits.min
      let maxVal: number | null | undefined = isLengthInMm ? limits.maxMetric : limits.max
      if (nutLengthExpression && name === "NutLength") {
        // It can be whatever the slot spacing's own limits allow
        const slots = parameterMap["NutSlotSpacing"]
        minVal = nutLengthFor((isLengthInMm ? slots?.minMetric : slots?.min) ?? NaN, displayValues)
        maxVal = nutLengthFor((isLengthInMm ? slots?.maxMetric : slots?.max) ?? NaN, displayValues)
      }

      if (minVal == null && maxVal == null) continue

      const unitSuffix = isLengthInMm ? ' mm' : ''

      if (minVal != null && numValue < minVal) {
        newErrors[name] = `Min: ${minVal}${unitSuffix}`
      } else if (maxVal != null && numValue > maxVal) {
        newErrors[name] = `Max: ${maxVal}${unitSuffix}`
      }
    }
    setValidationErrors(newErrors)
    if (Object.keys(newErrors).length === 0) {
      setShowErrorFilter(false)
    }
  }, [displayValues, parameterMap, documentUnit, radiusMode, nutLengthExpression])

  // ── Derived values ─────────────────────────────────────────────
  const finalDisplayValues = useMemo(() => {
    const next = { ...displayValues }
    if (scaleMode === "single") {
      next["ScaleLengthTreb"] = displayValues["ScaleLengthBass"] ?? ""
    }
    if (radiusMode === "straight") {
      next["HeelRadius"] = displayValues["NutRadius"] ?? ""
    }
    if (radiusMode === "flat") {
      const flatSentinel = isMetricUnit(documentUnit) ? "254000" : "10000"
      next["NutRadius"] = flatSentinel
      next["HeelRadius"] = flatSentinel
    }
    return next
  }, [displayValues, scaleMode, radiusMode, documentUnit])

  // Compared with the payload, not with what Apply compares to: a loaded
  // template differs from the design without anything having been typed.
  useEffect(() => {
    const expressions: Record<string, string> = {}
    for (const [name, value] of Object.entries(finalDisplayValues)) {
      // These also depend on the scale and radius modes chosen above the list
      const followsMode = ["ScaleLengthTreb", "NutRadius", "HeelRadius"].includes(name)
      if (value && (followsMode || !expressionsEqual(value, payloadValues[name] ?? ""))) {
        expressions[name] = buildExpression(name, value)
      }
    }
    onUnappliedValuesChange?.(expressions)
    // finalDisplayValues changes whenever anything buildExpression reads does
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finalDisplayValues, payloadValues, onUnappliedValuesChange])

  const modifiedCount = payload
    ? Object.entries(finalDisplayValues).filter(([name, val]) => {
      const original = originalExpressions[name]
      return original !== undefined && !expressionsEqual(val, original)
    }).length
    : 0

  const scaleModeChanged = scaleMode !== originalScaleMode
  const radiusModeChanged = radiusMode !== originalRadiusMode
  const stringTypeChanged = stringType !== originalStringType
  const optionCount = countChoices(optionChoices)
  const initialChangeCount = isInitial ? (modifiedCount + (scaleModeChanged ? 1 : 0) + (radiusModeChanged ? 1 : 0) + (stringTypeChanged ? 1 : 0) + optionCount) : 0
  const liveChangeCount = modifiedCount + (stringTypeChanged ? 1 : 0) + pendingParams.length
  const hasChanges = modifiedCount > 0 || scaleModeChanged || radiusModeChanged || stringTypeChanged || optionCount > 0
  const hasPending = pendingParams.length > 0
  const canUndo = historyIndex >= 0
  const canRedo = historyIndex < history.length - 1
  const hasValidationErrors = Object.keys(validationErrors).length > 0

  // ── Handlers ────────────────────────────────────────────────────
  function handleParamChange(name: string, newVal: string) {
    setDisplayValues((prev) => {
      const next = { ...prev, [name]: newVal }
      if (scaleMode === "single" && name === "ScaleLengthBass") {
        next["ScaleLengthTreb"] = newVal
      }
      if (radiusMode === "straight" && name === "NutRadius") {
        next["HeelRadius"] = newVal
      }
      if (nutLengthExpression && name === "NutLength") return withSlotSpacing(next)
      if (isNutLengthInput(name)) return updateNutLength(next)
      return next
    })
  }

  /** Bring Nut Length in line with the values it follows, if it is linked to them. */
  function updateNutLength(values: Record<string, string>): Record<string, string> {
    return nutLengthExpression ? withNutLength(values) : values
  }

  function handleParamBlur(name: string, currentValOverride?: string) {
    if (nutLengthExpression && name === "NutLength") {
      // Typing a length really edits the slot spacing, so that is what undo restores
      setDisplayValues(updateNutLength)
      name = "NutSlotSpacing"
    }
    const currentVal = currentValOverride ?? displayValues[name] ?? ""
    const startVal = editStartValues[name] ?? originalExpressions[name] ?? ""

    if (expressionsEqual(currentVal, startVal)) {
      setEditStartValues((prev) => {
        const next = { ...prev }
        delete next[name]
        return next
      })
      return
    }

    const trimmed = history.slice(0, historyIndex + 1)
    trimmed.push({ name, oldVal: startVal, newVal: currentVal })

    if (scaleMode === "single" && name === "ScaleLengthBass") {
      const trebStart = editStartValues["ScaleLengthTreb"] ?? originalExpressions["ScaleLengthTreb"] ?? ""
      const trebCurrent = displayValues["ScaleLengthTreb"] ?? ""
      if (!expressionsEqual(trebCurrent, trebStart)) {
        trimmed.push({ name: "ScaleLengthTreb", oldVal: trebStart, newVal: trebCurrent })
      }
    }

    if (radiusMode === "straight" && name === "NutRadius") {
      const heelStart = editStartValues["HeelRadius"] ?? originalExpressions["HeelRadius"] ?? ""
      const heelCurrent = displayValues["HeelRadius"] ?? ""
      if (!expressionsEqual(heelCurrent, heelStart)) {
        trimmed.push({ name: "HeelRadius", oldVal: heelStart, newVal: heelCurrent })
      }
    }

    const maxHistory = 50
    const capped = trimmed.length > maxHistory ? trimmed.slice(-maxHistory) : trimmed
    setHistory(capped)
    setHistoryIndex(capped.length - 1)

    setEditStartValues((prev) => {
      const next = { ...prev }
      delete next[name]
      if (name === "ScaleLengthBass") delete next["ScaleLengthTreb"]
      if (name === "NutRadius") delete next["HeelRadius"]
      return next
    })
  }

  function handleParamFocus(name: string) {
    if (nutLengthExpression && name === "NutLength") name = "NutSlotSpacing"
    if (!editStartValues.hasOwnProperty(name)) {
      setEditStartValues((prev) => ({
        ...prev,
        [name]: displayValues[name] ?? ""
      }))
    }
  }

  function handleUndo() {
    if (!canUndo) return
    const entry = history[historyIndex]
    setDisplayValues((prev) => updateNutLength({ ...prev, [entry.name]: entry.oldVal }))
    setHistoryIndex(historyIndex - 1)
  }

  function handleUndoTo(relativeIndex: number) {
    if (!canUndo) return
    const stepsToUndo = relativeIndex + 1
    let newIndex = historyIndex

    setDisplayValues((prev) => {
      const next = { ...prev }
      for (let i = 0; i < stepsToUndo; i++) {
        const entry = history[newIndex]
        next[entry.name] = entry.oldVal
        newIndex--
      }
      return updateNutLength(next)
    })
    setHistoryIndex(newIndex)
  }

  function handleRedo() {
    if (!canRedo) return
    const entry = history[historyIndex + 1]
    setDisplayValues((prev) => updateNutLength({ ...prev, [entry.name]: entry.newVal }))
    setHistoryIndex(historyIndex + 1)
  }

  function handleRedoTo(relativeIndex: number) {
    if (!canRedo) return
    const stepsToRedo = relativeIndex + 1
    let newIndex = historyIndex

    setDisplayValues((prev) => {
      const next = { ...prev }
      for (let i = 0; i < stepsToRedo; i++) {
        const entry = history[newIndex + 1]
        next[entry.name] = entry.newVal
        newIndex++
      }
      return updateNutLength(next)
    })
    setHistoryIndex(newIndex)
  }

  function handleResetAll() {
    setDisplayValues({ ...originalExpressions })
    setScaleMode(originalScaleMode)
    setRadiusMode(originalRadiusMode)
    onStringTypeChange(originalStringType)
    onOptionChoicesChange(NO_CHOICES)
    radiusSessionRef.current = EMPTY_RADIUS_SESSION
    setHistory([])
    setHistoryIndex(-1)
  }

  function handleRemovePendingParam(id: string) {
    setPendingParams((prev) => prev.filter((p) => p.id !== id))
  }

  function handlePendingParamChange(id: string, value: string) {
    setPendingParams((prev) => prev.map((p) => p.id === id ? { ...p, value } : p))
  }

  function defaultDisplayValue(name: string): string {
    const param = payload?.groups.flatMap((g) => g.parameters).find((p) => p.name === name)
    const value = isMetricUnit(documentUnit) && param?.defaultMetric ? param.defaultMetric : param?.default
    return stripTrailingZeros(value ?? "")
  }

  function buildExpression(name: string, displayVal: string): string {
    const unit = parameterMap[name]?.unit || ""
    if (nutLengthExpression && name === "NutLength") return nutLengthExpression
    if (!displayVal) return ""
    if (scaleMode === "single" && name === "ScaleLengthTreb") return "ScaleLengthBass"
    if (radiusMode === "straight" && name === "HeelRadius") return "NutRadius"
    const isParameterRef = /^[A-Za-z_][A-Za-z0-9_]*$/.test(displayVal)
    if (isParameterRef) return displayVal
    if (!unit) return displayVal
    return `${displayVal} ${unit}`
  }

  function buildPendingExpression(p: PendingParam): string {
    const unit = p.unitKind === "length" ? documentUnit : p.unitKind === "angle" ? "deg" : ""
    return unit ? `${p.value} ${unit}` : p.value
  }

  function handleAddCustomCategory(id: string, label: string) {
    setCustomCategories((prev) => [...prev, { id, label }])
  }

  function handleRemoveCustomCategory(id: string) {
    setCustomCategories((prev) => prev.filter((cat) => cat.id !== id))
  }

  // ── Render ──────────────────────────────────────────────────────
  return (
    <StudioProvider>
    <div className="flex flex-col flex-1 min-h-0">
      {/* In a short palette everything but the action bar scrolls, with the
          preview kept at the top. Otherwise only the parameter groups do. */}
      <div className="contents short:block short:flex-1 short:min-h-0 short:overflow-y-auto">
      {/* The one page without a visible title, to leave the room to the settings */}
      <h1 className="sr-only">Parameters</h1>

      {/* Scale & Radius mode selectors */}
      <div className="shrink-0 border-y border-border bg-muted/30">
        <div className="relative flex items-center gap-4 py-1.5 px-4 wide:flex-wrap wide:gap-y-1.5 max-[560px]:items-end max-[560px]:gap-2">
          <div className="flex items-center gap-2 max-[560px]:flex-1 max-[560px]:min-w-0 max-[560px]:flex-col max-[560px]:items-stretch max-[560px]:gap-1">
            <label className="text-xs font-medium text-muted-foreground whitespace-nowrap">
              Scale Length:
            </label>
            <Select
              value={scaleMode}
              onValueChange={(value: string) => {
                if (value === "single" || value === "multi") {
                  setScaleMode(value)
                }
              }}
            >
              <SelectTrigger
                className={[
                  "w-[140px] max-[560px]:w-full h-8 text-xs",
                  scaleMode !== originalScaleMode ? "ring-2 ring-amber-400 focus:ring-2 focus:ring-amber-400" : "",
                ].join(" ")}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="single">Single Scale</SelectItem>
                <SelectItem value="multi">Multi-scale</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2 max-[560px]:flex-1 max-[560px]:min-w-0 max-[560px]:flex-col max-[560px]:items-stretch max-[560px]:gap-1">
            <label className="text-xs font-medium text-muted-foreground whitespace-nowrap">
              Radius:
            </label>
            <Select
              value={radiusMode}
              onValueChange={(value: string) => {
                if (value === "compound" || value === "straight" || value === "flat") {
                  const prevMode = radiusMode

                  const shown = { nut: displayValues["NutRadius"] ?? "", heel: displayValues["HeelRadius"] ?? "" }
                  radiusSessionRef.current = noteRadii(radiusSessionRef.current, prevMode, shown)
                  const radii = radiiOnEntering(
                    value, prevMode, shown, radiusSessionRef.current, payload?.rememberedRadii,
                    { nut: defaultDisplayValue("NutRadius"), heel: defaultDisplayValue("HeelRadius") },
                  )
                  if (radii) {
                    setDisplayValues(prev => ({ ...prev, NutRadius: radii.nut, HeelRadius: radii.heel }))
                  }

                  setRadiusMode(value)
                }
              }}
            >
              <SelectTrigger
                className={[
                  "w-[120px] max-[560px]:w-full h-8 text-xs",
                  radiusMode !== originalRadiusMode ? "ring-2 ring-amber-400 focus:ring-2 focus:ring-amber-400" : "",
                ].join(" ")}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="compound">Compound</SelectItem>
                <SelectItem value="straight">Straight</SelectItem>
                <SelectItem value="flat">Flat</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* The smaller palettes have no room for it. They still draw the strings picked. */}
          {isStudio && current && (
            <StringTypeSelect
              value={stringType}
              shown={shownStringType(current)}
              isChanged={stringTypeChanged}
              onChange={onStringTypeChange}
            />
          )}

          {isStudio && <div className="ml-auto"><DrawingStyleControl /></div>}

          {payload && (
            <div className="ml-auto wide:ml-0">
              <OptionsPanel
                isChoosing={isChoosingOptions}
                states={optionStates}
                values={current}
                choices={optionChoices}
                onChoicesChange={onOptionChoicesChange}
                onHeelCurveToggle={(enabled: boolean) => {
                  const flatValue = isMetricUnit(documentUnit) ? '254000 mm' : '10000 in'
                  const defaultValue = isMetricUnit(documentUnit) ? '102 mm' : '4 in'
                  setDisplayValues(prev => ({
                    ...prev,
                    HeelCurveRadius: enabled ? (originalExpressions["HeelCurveRadius"] || defaultValue) : flatValue,
                  }))
                }}
              />
            </div>
          )}
        </div>
      </div>

      {isStudio ? (
        <StudioBoard
          drawing={studio.drawing}
          problem={studio.problem}
          part={part}
          onPartChange={handlePartChange}
          settingText={settingText}
          settingValue={(name) => current && extractParamValue(current, name)}
        />
      ) : current && (
        <FretboardPreview
          payload={current}
          hasInvalidValue={SHAPE_SETTINGS.some((name) => name in validationErrors)}
          open={prefs.showPreview}
          onOpenChange={(open) => updatePrefs({ showPreview: open })}
        />
      )}

      {/* The settings, beside the drawings of the studio view */}
      <div className="contents wide:flex wide:flex-1 wide:min-h-0">
      <div className="contents wide:flex wide:flex-1 wide:min-w-0 wide:flex-col wide:border-r wide:border-border">
      {/* Search bar and status banners */}
      <div className="shrink-0 border-b border-border">
        <div className="px-4 py-2 medium:flex medium:flex-wrap medium:items-center medium:gap-x-4 medium:gap-y-2">
          <div className="relative medium:min-w-48 medium:flex-1">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search parameters..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={[
                "w-full h-8 pl-8 pr-3 text-xs rounded-lg",
                "border bg-background",
                "focus:outline-none focus:ring-1 focus:ring-ring",
                "placeholder:text-muted-foreground/50",
                "border-input",
              ].join(" ")}
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 hover:bg-muted rounded transition-colors"
                aria-label="Clear search"
              >
                <X size={12} />
              </button>
            )}
          </div>
          {hasUnused && (
            <div className="mt-2 medium:mt-0 flex items-center gap-2">
              <Checkbox
                id="hide-unused-settings"
                checked={prefs.hideUnusedSettings}
                onCheckedChange={(checked) => updatePrefs({ hideUnusedSettings: checked === true })}
              />
              <label htmlFor="hide-unused-settings" className="text-xs text-muted-foreground cursor-pointer select-none">
                Only show settings that change the model
              </label>
            </div>
          )}
        </div>

        {showErrorFilter && hasValidationErrors && (
          <div className="px-4 pb-3">
            <div className="rounded-md border border-red-300 bg-red-50 dark:border-red-800 dark:bg-red-950/40 px-3 py-2 text-xs text-red-800 dark:text-red-200 flex items-center justify-between gap-2">
              <span>Showing {Object.keys(validationErrors).length} out-of-range parameter{Object.keys(validationErrors).length !== 1 ? "s" : ""}</span>
              <button
                onClick={() => setShowErrorFilter(false)}
                className="p-0.5 hover:bg-red-100 dark:hover:bg-red-900/40 rounded transition-colors shrink-0"
                title="Show all parameters"
              >
                <X size={12} />
              </button>
            </div>
          </div>
        )}

        {applyErrors.length > 0 && (
          <div className="px-4 pb-3">
            <div role="alert" className="rounded-md border border-red-300 bg-red-50 dark:border-red-800 dark:bg-red-950/40 px-3 py-2 text-xs text-red-800 dark:text-red-200 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold">Some changes were not applied</p>
                <ul className="mt-1 space-y-0.5 max-h-32 overflow-y-auto break-words">
                  {applyErrors.map((message, i) => <li key={i}>{message}</li>)}
                </ul>
                <button
                  onClick={() => openUrl(problemReportUrl(applyErrors, reportContext))}
                  className="mt-2 inline-flex items-center gap-1.5 rounded border border-current px-2 py-1 font-semibold hover:bg-red-100 dark:hover:bg-red-900/40 transition-colors"
                >
                  <Bug size={12} />
                  Report on GitHub
                </button>
                <p className="mt-1 opacity-80">
                  Opens a filled-in report in your browser. You can edit it first, and nothing is sent until you submit it. Reports are public and need a GitHub account.
                </p>
              </div>
              <button
                onClick={() => setApplyErrors([])}
                className="p-0.5 hover:bg-red-100 dark:hover:bg-red-900/40 rounded transition-colors shrink-0"
                title="Dismiss"
              >
                <X size={12} />
              </button>
            </div>
          </div>
        )}

        {showImportSuccess && (
          <div className="px-4 pb-3">
            <div className="rounded-md border border-green-300 bg-green-50 dark:border-green-800 dark:bg-green-950/40 px-3 py-2 text-xs text-green-800 dark:text-green-200 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5">
                <Check size={14} />
                Design parameters imported successfully.
              </span>
              <button
                onClick={onDismissImportSuccess}
                className="p-0.5 hover:bg-green-100 dark:hover:bg-green-900/40 rounded transition-colors shrink-0"
                title="Dismiss"
              >
                <X size={12} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Parameter groups */}
      {/* Radix lays the content out as a table, which won't get narrower than its rows */}
      <ScrollArea className="flex-1 short:overflow-visible [&>[data-radix-scroll-area-viewport]>div]:!block">
        <SettingWatcher>
        <div className="px-4 py-3 space-y-2">
          {/* Notices about the design */}
          {payload && ((isInitial && !dismissedWarnings.has("initial")) || (payload.missing.length > 0 && !dismissedWarnings.has("missing")) || (payload.extra.length > 0 && !dismissedWarnings.has("extra"))) && (
            <div className="space-y-2">
              {isInitial && !dismissedWarnings.has("initial") && (
                <div className="rounded-md border border-blue-300 bg-blue-50 dark:border-blue-800 dark:bg-blue-950/40 px-3 py-2 text-xs text-blue-800 dark:text-blue-200 flex items-center justify-between gap-2">
                  <span>Configure parameters, then click "Import &amp; Apply" to create the model.</span>
                  <button
                    onClick={() => setDismissedWarnings((prev) => new Set([...prev, "initial"]))}
                    className="p-0.5 hover:bg-blue-100 dark:hover:bg-blue-900/40 rounded transition-colors shrink-0"
                    title="Dismiss"
                  >
                    <X size={12} />
                  </button>
                </div>
              )}
              {!isInitial && payload.missing.length > 0 && !dismissedWarnings.has("missing") && (
                <div className="rounded-md border border-yellow-300 bg-yellow-50 dark:border-yellow-800 dark:bg-yellow-950/40 px-3 py-2 text-xs text-yellow-800 dark:text-yellow-200 flex items-center justify-between gap-2">
                  <span>Missing parameters: {payload.missing.join(", ")}</span>
                  <button
                    onClick={() => setDismissedWarnings((prev) => new Set([...prev, "missing"]))}
                    className="p-0.5 hover:bg-yellow-100 dark:hover:bg-yellow-900/40 rounded transition-colors shrink-0"
                    title="Dismiss"
                  >
                    <X size={12} />
                  </button>
                </div>
              )}
              {!isInitial && payload.extra.length > 0 && !dismissedWarnings.has("extra") && (
                <div className="rounded-md border border-blue-300 bg-blue-50 dark:border-blue-800 dark:bg-blue-950/40 px-3 py-2 text-xs text-blue-800 dark:text-blue-200 flex items-center justify-between gap-2">
                  <span>Extra parameters (not in schema): {payload.extra.join(", ")}</span>
                  <button
                    onClick={() => setDismissedWarnings((prev) => new Set([...prev, "extra"]))}
                    className="p-0.5 hover:bg-blue-100 dark:hover:bg-blue-900/40 rounded transition-colors shrink-0"
                    title="Dismiss"
                  >
                    <X size={12} />
                  </button>
                </div>
              )}
            </div>
          )}

          {!payload ? (
            <p className="text-sm text-muted-foreground">Loading parameters...</p>
          ) : (
            <>
              <DndContext
                sensors={dndSensors}
                collisionDetection={closestCenter}
                onDragStart={handleGroupDragStart}
                onDragEnd={handleGroupDragEnd}
              >
                <SortableContext items={sortedGroups.map((g) => g.id)} strategy={verticalListSortingStrategy}>
                  {sortedGroups.map((group: ParameterGroup) => (
                    <SortableGroupItem key={group.id} id={group.id}>
                      {(dragHandleProps) => (
                        <GroupSection
                          group={group}
                          displayValues={displayValues}
                          originalExpressions={originalExpressions}
                          onChange={handleParamChange}
                          onFocus={handleParamFocus}
                          onBlur={handleParamBlur}
                          {...sectionState(group.id)}
                          hideUnused={prefs.hideUnusedSettings}
                          searchQuery={searchQuery}
                          scaleMode={scaleMode}
                          radiusMode={radiusMode}
                          documentUnit={payload.documentUnit ?? "in"}
                          validationErrors={validationErrors}
                          editStartValues={editStartValues}
                          errorFilter={showErrorFilter ? new Set(Object.keys(validationErrors)) : null}
                          partFilter={partFilter}
                          pendingParams={pendingParams.filter((p) => p.groupId === group.id)}
                          categorizedExtras={(payload.extraParams ?? []).filter((p) => p.group === group.id)}
                          groupSchemas={payload.groups.map((g) => ({ id: g.id, label: g.label }))}
                          isAddFormOpen={activeAddFormGroupId === group.id}
                          onOpenAddForm={() => { setActiveAddFormGroupId(group.id); setActiveAddFormCustomCategoryId(null) }}
                          onCloseAddForm={() => setActiveAddFormGroupId(null)}
                          onRemovePendingParam={handleRemovePendingParam}
                          onPendingParamChange={handlePendingParamChange}
                          allParamNames={allParamNames}
                          showAddButton={!isInitial}
                          customCategories={customCategories}
                          onAddCustomCategory={handleAddCustomCategory}
                          onRemoveCustomCategory={handleRemoveCustomCategory}
                          isInitial={isInitial}
                          disabled={group.id === "scallops" || group.id === "fall_away"}
                          dragHandleProps={dragHandleProps}
                        />
                      )}
                    </SortableGroupItem>
                  ))}
                </SortableContext>
                <DragOverlay>
                  {activeGroupForOverlay && (
                    <div className="border border-border rounded-lg bg-muted/40 shadow-lg opacity-90">
                      <div className="flex items-center gap-2 px-3 py-2">
                        <GripVertical size={12} className="text-muted-foreground" />
                        <LayoutGrid size={13} className="text-muted-foreground shrink-0" />
                        <span className="text-xs font-semibold font-heading">{activeGroupForOverlay.label}</span>
                      </div>
                    </div>
                  )}
                </DragOverlay>
              </DndContext>

              {!isInitial && !part && customCategories.map((cat) => (
                <CustomCategorySection
                  key={cat.id}
                  {...sectionState(cat.id)}
                  category={cat}
                  extraParams={(payload.extraParams ?? []).filter((p) => p.group === cat.id)}
                  displayValues={displayValues}
                  originalExpressions={originalExpressions}
                  onChange={handleParamChange}
                  onFocus={handleParamFocus}
                  onBlur={handleParamBlur}
                  searchQuery={searchQuery}
                  parameterMap={parameterMap}
                  groupSchemas={payload.groups.map((g) => ({ id: g.id, label: g.label }))}
                  allParamNames={allParamNames}
                  customCategories={customCategories}
                  onAddCustomCategory={handleAddCustomCategory}
                  onRemoveCustomCategory={handleRemoveCustomCategory}
                  documentUnit={documentUnit}
                  isAddFormOpen={activeAddFormCustomCategoryId === cat.id}
                  onOpenAddForm={() => { setActiveAddFormCustomCategoryId(cat.id); setActiveAddFormGroupId(null) }}
                  onCloseAddForm={() => setActiveAddFormCustomCategoryId(null)}
                />
              ))}

              {!part && payload.extraParams && payload.extraParams.some((p) => !p.group) && (
                <UncategorizedSection
                  {...sectionState("uncategorized")}
                  extraParams={payload.extraParams.filter((p) => !p.group)}
                  displayValues={displayValues}
                  originalExpressions={originalExpressions}
                  onChange={handleParamChange}
                  onFocus={handleParamFocus}
                  onBlur={handleParamBlur}
                  searchQuery={searchQuery}
                  parameterMap={parameterMap}
                  groupSchemas={payload.groups.map((g) => ({ id: g.id, label: g.label }))}
                  allParamNames={allParamNames}
                  customCategories={customCategories}
                  onAddCustomCategory={handleAddCustomCategory}
                  onRemoveCustomCategory={handleRemoveCustomCategory}
                  documentUnit={documentUnit}
                />
              )}
            </>
          )}
        </div>
        </SettingWatcher>
      </ScrollArea>
      </div>
      {isStudio && (
        <aside className="w-[38%] max-w-[480px] fullwidth:w-[42%] fullwidth:max-w-[900px] shrink-0 overflow-y-auto px-4 py-3 short:overflow-visible">
          <StudioSections drawing={studio.drawing} isCurrent={!studio.problem} part={part} />
        </aside>
      )}
      </div>
      </div>

      {/* Action bar */}
      <TooltipProvider delayDuration={500}>
        <footer className="flex items-center gap-2 px-3 py-1.5 border-t border-border bg-card shrink-0">
          <IconTooltip label="Refresh from Fusion">
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => {
              sendToPython("GET_MODEL_STATE")
            }}>
              <RefreshCw size={14} />
            </Button>
          </IconTooltip>

          <IconTooltip label="Reset to baseline">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              disabled={!hasChanges && !hasPending}
              onClick={() => { handleResetAll(); setPendingParams([]) }}
            >
              <RotateCcw size={14} />
            </Button>
          </IconTooltip>

          <Button
            size="sm"
            className={`flex-1 ${hasValidationErrors ? "bg-red-500 hover:bg-red-600 text-white" : ""}`}
            disabled={!hasValidationErrors && (!isInitial && !hasChanges && !hasPending)}
            onClick={() => {
              if (hasValidationErrors) {
                setShowErrorFilter(true)
                return
              }
              const creates = pendingParams.map((p) => ({
                name: p.name,
                expression: buildPendingExpression(p),
                description: p.description,
                groupId: p.groupId,
              }))

              if (isInitial) {
                const changedParams: Record<string, string> = {}
                for (const [name, displayVal] of Object.entries(finalDisplayValues)) {
                  const original = originalExpressions[name]
                  const isScaleModeChange = name === "ScaleLengthTreb" && scaleModeChanged
                  if (original === undefined || !expressionsEqual(displayVal, original) || isScaleModeChange) {
                    changedParams[name] = buildExpression(name, displayVal)
                  }
                }

                if (radiusModeChanged) {
                  const flatValue = isMetricUnit(payload?.documentUnit) ? '254000 mm' : '10000 in'
                  if (radiusMode === 'flat') {
                    changedParams['NutRadius'] = flatValue
                    changedParams['HeelRadius'] = flatValue
                  } else if (radiusMode === 'straight') {
                    changedParams['HeelRadius'] = 'NutRadius'
                  } else if (radiusMode === 'compound') {
                    if (!changedParams['NutRadius']) {
                      changedParams['NutRadius'] = originalExpressions['NutRadius'] || ''
                    }
                    if (!changedParams['HeelRadius']) {
                      changedParams['HeelRadius'] = originalExpressions['HeelRadius'] || ''
                    }
                  }
                }

                setHistory([])
                setHistoryIndex(-1)
                sendToPython("APPLY_PARAMS", { updates: changedParams, creates, options: optionRequests(optionChoices), stringType })
              } else {
                const changed: Record<string, string> = {}
                for (const [name, displayVal] of Object.entries(finalDisplayValues)) {
                  const original = originalExpressions[name]
                  const isScaleModeChange = name === "ScaleLengthTreb" && scaleModeChanged
                  if (original !== undefined && (!expressionsEqual(displayVal, original) || isScaleModeChange)) {
                    changed[name] = buildExpression(name, displayVal)
                  }
                }
                // Sent for a mode change even with nothing else to apply:
                // the add-in answers with the design's new values.
                if (Object.keys(changed).length > 0 || creates.length > 0 || radiusModeChanged || stringTypeChanged) {
                  sendToPython("APPLY_PARAMS", {
                    updates: changed,
                    creates,
                    ...(radiusModeChanged ? { radiusMode } : {}),
                    ...(stringTypeChanged ? { stringType } : {}),
                  })
                }
              }
            }}
          >
            {hasValidationErrors
              ? "Please Fix Input Out of Range"
              : isInitial
                ? initialChangeCount > 0
                  ? `Import & Apply ${initialChangeCount} change${initialChangeCount !== 1 ? "s" : ""}`
                  : "Quick-Load Default"
                : hasChanges || hasPending
                  ? `Apply ${liveChangeCount} change${liveChangeCount !== 1 ? "s" : ""}${hasPending ? ` (${pendingParams.length} new)` : ""}`
                  : "Apply to Model"}
          </Button>

          <HistoryPopover
            history={history}
            historyIndex={historyIndex}
            direction="undo"
            disabled={!canUndo}
            onSelect={(idx) => handleUndoTo(idx)}
          >
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              disabled={!canUndo}
              onClick={handleUndo}
            >
              <Undo2 size={14} />
            </Button>
          </HistoryPopover>

          <HistoryPopover
            history={history}
            historyIndex={historyIndex}
            direction="redo"
            disabled={!canRedo}
            onSelect={(idx) => handleRedoTo(idx)}
          >
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              disabled={!canRedo}
              onClick={handleRedo}
            >
              <Redo2 size={14} />
            </Button>
          </HistoryPopover>
        </footer>
      </TooltipProvider>
    </div>
    </StudioProvider>
  )
}
