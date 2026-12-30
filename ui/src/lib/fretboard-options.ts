import { ArrowLeftRight, Circle, Eye, Zap } from "lucide-react"
import type { OutgoingAction } from "@/lib/fusion-bridge"
import { convertLength, extractParamValue } from "@/lib/guitar-math"
import { isMetricUnit } from "@/lib/units"
import type { BoardOptions, GroupState, ModelPayload, OptionStates } from "@/types"

// ── Toggle items config ─────────────────────────────────────────────
//
// Each entry describes one timeline toggle shown in the Options drawer.
// All of them are on in the fretboard templates.
// Add new toggles here — no other code changes needed.

export const TOGGLE_ITEMS = [
    { name: "Fret Slot Cuts", label: "Fret Slot Cuts", type: "Group" },
    { name: "Nut Slot", label: "Nut Slot", type: "Group" },
    { name: "Fret Markers", label: "Fret Markers", type: "Group" },
    { name: "Heel Curve Fillet", label: "Heel Curve Fillet", type: "Feature" },
] as const

export type ToggleItem = typeof TOGGLE_ITEMS[number]

// ── Action buttons config ─────────────────────────────────────────────────────
//
// Each entry describes one button shown in the Options drawer footer area.
// templateIndex is the state the fretboard templates are saved in.
// A new button also needs its action handled in entry.py.

export const ACTION_BUTTONS = [
    {
        id: "markerStyle",
        icon: ArrowLeftRight,
        label: "Markers",
        states: ["Circles", "Offset"],
        templateIndex: 0,
        fusionAction: "REMAP_HOLE_TO_SELECTION_SET",
        buildPayload: (index: number) => ({
            holeName: "Markers Top - Circles",
            selectionSetName: ["Markers Top - Circles", "Markers Top - Offset"][index],
        }),
        resultAction: "HOLE_POSITION_RESULT",
    },
    {
        id: "zeroFret",
        icon: Zap,
        label: "Zero Fret",
        states: ["Off", "On"],
        templateIndex: 0,
        fusionAction: "TOGGLE_ZERO_FRET",
        buildPayload: (index: number) => ({ enabled: index === 1 }),
        resultAction: "ZERO_FRET_RESULT",
    },
    {
        id: "blindFrets",
        icon: Eye,
        label: "Blind Frets",
        states: ["Off", "On"],
        templateIndex: 1,
        fusionAction: "TOGGLE_BLIND_FRETS",
        buildPayload: (index: number) => ({ enabled: index === 1 }),
        resultAction: "BLIND_FRETS_RESULT",
    },
    {
        id: "heelCurve",
        icon: Circle,
        label: "Heel Curve",
        states: ["Off", "On"],
        templateIndex: 1,
        fusionAction: "TOGGLE_HEEL_CURVE",
        buildPayload: (index: number) => ({ enabled: index === 1 }),
        resultAction: "HEEL_CURVE_RESULT",
    },
] as const

export type ActionButton = typeof ACTION_BUTTONS[number]

/** Timeline items can have a number after their name, as in "Nut Slot:1". */
export function findItem(groups: GroupState[], name: string): GroupState | undefined {
    return groups.find(group => group.name === name || group.name.startsWith(name + ":"))
}

// What the buttons set these to, as in feature_toggles.py
const BLIND_INCHES = 0.0625
const FLAT_INCHES = 10000

// ── Choices made before there is a fretboard ──────────────────────────────────

/** What was picked before importing. */
export interface OptionChoices {
    /** Names of the toggles that are switched off */
    off: string[]
    /** State index by button id */
    buttons: Record<string, number>
}

export const NO_CHOICES: OptionChoices = { off: [], buttons: {} }

export function countChoices(choices: OptionChoices): number {
    return choices.off.length + Object.keys(choices.buttons).length
}

export function flipToggle(choices: OptionChoices, name: string): OptionChoices {
    const isOff = choices.off.includes(name)
    return { ...choices, off: isOff ? choices.off.filter(n => n !== name) : [...choices.off, name] }
}

export function pickButtonState(choices: OptionChoices, button: ActionButton, index: number): OptionChoices {
    return { ...choices, buttons: { ...choices.buttons, [button.id]: index } }
}

/** The state each button would have after importing these values without picking anything.
 *
 * Two of them follow from a setting, which a loaded template can hold in its
 * switched off form. */
export function statesWithoutChoices(payload: ModelPayload | null): Record<string, number> {
    const states: Record<string, number> = Object.fromEntries(ACTION_BUTTONS.map(button => [button.id, button.templateIndex]))
    const blindFret = payload && extractParamValue(payload, "BlindFret")
    const curveRadius = payload && extractParamValue(payload, "HeelCurveRadius")
    if (blindFret != null) states.blindFrets = blindFret > 0 ? 1 : 0
    if (curveRadius != null) states.heelCurve = curveRadius < convertLength(FLAT_INCHES - 1, "in", payload?.documentUnit ?? "in") ? 1 : 0
    return states
}

/** Leaves out the picks that change nothing. */
export function neededChoices(choices: OptionChoices, payload: ModelPayload | null): OptionChoices {
    const without = statesWithoutChoices(payload)
    return {
        ...choices,
        buttons: Object.fromEntries(Object.entries(choices.buttons).filter(([id, index]) => index !== without[id])),
    }
}

/** The messages that make these choices in a new fretboard, in the order to run them. */
export function optionRequests(choices: OptionChoices): { action: OutgoingAction; data: Record<string, unknown> }[] {
    // The buttons go first: markers have to be there to be moved, and turning
    // on Zero Fret cuts a slot that turning off Fret Slot Cuts then removes.
    const requests: { action: OutgoingAction; data: Record<string, unknown> }[] = ACTION_BUTTONS
        .filter(button => button.id in choices.buttons)
        .map(button => ({ action: button.fusionAction, data: button.buildPayload(choices.buttons[button.id]) }))

    const changes = TOGGLE_ITEMS
        .filter(item => choices.off.includes(item.name))
        .map((item): { name: string; type: string; suppressed: boolean } => ({ name: item.name, type: item.type, suppressed: true }))
    if (choices.off.includes("Fret Slot Cuts") && choices.buttons.zeroFret === 1) {
        changes.push({ name: "Zero Fret Slot Cut", type: "Group", suppressed: true })
    }
    if (changes.length > 0) requests.push({ action: "APPLY_TIMELINE_CHANGES", data: { changes } })
    return requests
}

// ── What the drawings show ────────────────────────────────────────────────────

/** The fretboard that importing with these picks would give. */
export function boardFromChoices(choices: OptionChoices, payload: ModelPayload): BoardOptions {
    const isOn = (name: ToggleItem["name"]) => !choices.off.includes(name)
    const { markerStyle, zeroFret, blindFrets, heelCurve } = choices.buttons
    const unit = payload.documentUnit ?? "in"

    const values: Record<string, number> = {}
    if (blindFrets !== undefined) values.BlindFret = convertLength(blindFrets === 1 ? BLIND_INCHES : -BLIND_INCHES, "in", unit)
    if (heelCurve === 0) values.HeelCurveRadius = convertLength(FLAT_INCHES, "in", unit)
    if (heelCurve === 1) {
        // There is no earlier radius to go back to yet, so this gives the default
        const setting = payload.groups.flatMap(group => group.parameters).find(param => param.name === "HeelCurveRadius")
        const isMetric = isMetricUnit(unit) && setting?.defaultMetric
        const radius = parseFloat((isMetric ? setting?.defaultMetric : setting?.default) ?? "")
        if (Number.isFinite(radius)) values.HeelCurveRadius = convertLength(radius, isMetric ? "mm" : "in", unit)
    }

    return {
        fretSlots: isOn("Fret Slot Cuts"),
        nutSlot: isOn("Nut Slot"),
        markers: isOn("Fret Markers"),
        heelFillet: isOn("Heel Curve Fillet"),
        offsetMarkers: markerStyle === 1,
        zeroFret: zeroFret === 1,
        zeroFretSlot: zeroFret === 1 && isOn("Fret Slot Cuts"),
        values,
    }
}

/** The fretboard the design has. Blind Frets and Heel Curve are in its settings. */
export function boardFromDesign({ groups, options }: OptionStates): BoardOptions {
    // One that was renamed or deleted can't be read, and is drawn
    const isOn = (name: string) => !findItem(groups, name)?.suppressed
    return {
        fretSlots: isOn("Fret Slot Cuts"),
        nutSlot: isOn("Nut Slot"),
        markers: isOn("Fret Markers"),
        heelFillet: isOn("Heel Curve Fillet"),
        offsetMarkers: options.markerStyle === 1,
        zeroFret: options.zeroFret === 1,
        zeroFretSlot: options.zeroFret === 1 && isOn("Zero Fret Slot Cut"),
    }
}
