import { useEffect, useState, useCallback, useMemo } from "react"
import { Button } from "@/components/ui/button"
import {
    Drawer,
    DrawerContent,
    DrawerTrigger,
    DrawerClose,
} from "@/components/ui/drawer"
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip"
import { sendToPython, addMessageHandler, onPythonMessage } from "@/lib/fusion-bridge"
import {
    ACTION_BUTTONS,
    TOGGLE_ITEMS,
    countChoices,
    findItem,
    flipToggle,
    pickButtonState,
    statesWithoutChoices,
    type ActionButton,
    type OptionChoices,
    type ToggleItem,
} from "@/lib/fretboard-options"
import type { ModelPayload, OptionStates } from "@/types"
import {
    Layers,
    ToggleLeft,
    ToggleRight,
    RefreshCw,
    AlertCircle,
    X,
} from "lucide-react"

interface OptionsPanelProps {
    onHeelCurveToggle?: (enabled: boolean) => void
    /** Whether the fretboard has yet to be imported, so choices are kept for that */
    isChoosing: boolean
    /** What the design has, or null until it has reported that */
    states: OptionStates | null
    /** The values that would be imported, two of which decide the state of a button */
    values: ModelPayload | null
    choices: OptionChoices
    onChoicesChange: (choices: OptionChoices) => void
}

// ── Component ─────────────────────────────────────────────────────────────────

export function OptionsPanel({ onHeelCurveToggle: _onHeelCurveToggle, isChoosing, states, values, choices, onChoicesChange }: OptionsPanelProps) {
    const groups = states?.groups ?? []
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [applyingGroups, setApplyingGroups] = useState<Set<string>>(new Set())
    const [isOpen, setIsOpen] = useState(false)

    const [actionLoading, setActionLoading] = useState<Record<string, boolean>>({})
    const choiceCount = isChoosing ? countChoices(choices) : 0

    const handleOpenChange = (open: boolean) => {
        setIsOpen(open)
    }

    const refreshGroupStates = useCallback(() => {
        setLoading(true)
        setError(null)
        sendToPython("GET_GROUP_STATES", {})
    }, [])

    const actionResultActions = useMemo(
        () => new Set<string>(ACTION_BUTTONS.map(a => a.resultAction)),
        []
    )

    useEffect(() => {
        return addMessageHandler((action: string, dataJson: string) => {
            const isKnown =
                action === "PUSH_GROUP_STATES" ||
                action === "TIMELINE_OPERATION_RESULT" ||
                actionResultActions.has(action)
            if (!isKnown) return
            try {
                const data = JSON.parse(dataJson)
                if (action === "PUSH_GROUP_STATES") {
                    setLoading(false)
                } else if (action === "TIMELINE_OPERATION_RESULT") {
                    if (!data.success) {
                        setError(data.message || "Operation failed")
                        setTimeout(() => setError(null), 3000)
                    }
                    setApplyingGroups(new Set())
                    setTimeout(() => refreshGroupStates(), 150)
                } else if (actionResultActions.has(action)) {
                    const btn = ACTION_BUTTONS.find(b => b.resultAction === action)
                    if (btn) setActionLoading(prev => ({ ...prev, [btn.id]: false }))
                    if (!data.success) {
                        setError(data.message || "Action failed")
                        setTimeout(() => setError(null), 4000)
                    }
                }
            } catch (e) {
                console.error("Options message parse error:", e)
            }
        })
    }, [refreshGroupStates, actionResultActions])

    useEffect(() => {
        if (isOpen) refreshGroupStates()
    }, [isOpen, refreshGroupStates])

    // The palette can be shown again for a different design with this still open.
    useEffect(() => {
        if (!isOpen) return
        return onPythonMessage("PALETTE_RESHOWN", refreshGroupStates)
    }, [isOpen, refreshGroupStates])

    // ── Handlers ──

    const handleToggle = (item: ToggleItem) => {
        if (isChoosing) {
            onChoicesChange(flipToggle(choices, item.name))
            return
        }

        const found = findItem(groups, item.name)
        if (!found) return

        setApplyingGroups(prev => new Set(prev).add(found.name))

        // Determine the new suppression state based on the group being toggled
        const newSuppressedState = !found.suppressed

        // When toggling Fret Slot Cuts and Zero Fret is enabled, also toggle Zero Fret Slot Cut with the same state
        const changes: Array<{ name: string; type: string; suppressed: boolean }> = [
            { name: found.name, type: item.type, suppressed: newSuppressedState }
        ]

        if (item.name === "Fret Slot Cuts" && states?.options.zeroFret === 1) {
            const zeroFretSlotCut = findItem(groups, "Zero Fret Slot Cut")
            if (zeroFretSlotCut) {
                changes.push({
                    name: zeroFretSlotCut.name,
                    type: "Group",
                    suppressed: newSuppressedState
                })
                setApplyingGroups(prev => new Set(prev).add(zeroFretSlotCut.name))
            }
        }

        sendToPython("APPLY_TIMELINE_CHANGES", { changes })
    }

    // The template's state shows for a button whose state could not be read
    const withoutChoices = statesWithoutChoices(values)
    const buttonIndex = (btn: ActionButton): number =>
        isChoosing
            ? choices.buttons[btn.id] ?? withoutChoices[btn.id]
            : states?.options[btn.id] ?? btn.templateIndex

    const handleActionButton = (btn: ActionButton) => {
        const nextIndex = (buttonIndex(btn) + 1) % btn.states.length
        if (isChoosing) {
            onChoicesChange(pickButtonState(choices, btn, nextIndex))
            return
        }

        setActionLoading(prev => ({ ...prev, [btn.id]: true }))
        // The label changes when Python reports the new state, not here, so a
        // change that fails leaves the button showing what the design has.
        sendToPython(btn.fusionAction, btn.buildPayload(nextIndex))
    }

    // ── Helpers ──

    const resolveGroupState = (groupName: string): { key: string | null; suppressed: boolean } => {
        if (isChoosing) return { key: groupName, suppressed: choices.off.includes(groupName) }
        const found = findItem(groups, groupName)
        return { key: found?.name ?? null, suppressed: found?.suppressed ?? false }
    }

    // ── Render ──

    const drawerContent = (
        <div className="flex flex-col h-full">

            {/* ── Header ── */}
            <div className="flex items-center gap-2 px-4 py-3 border-b border-border shrink-0">
                <Layers size={14} className="text-muted-foreground shrink-0" />
                <span className="text-sm font-bold font-heading flex-1">Customization Options</span>
                <Tooltip>
                    <TooltipTrigger asChild>
                        <button
                            onClick={refreshGroupStates}
                            disabled={loading}
                            className="h-7 w-7 flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors disabled:opacity-40"
                        >
                            <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
                        </button>
                    </TooltipTrigger>
                    <TooltipContent>Refresh</TooltipContent>
                </Tooltip>
                <DrawerClose asChild>
                    <button className="h-7 w-7 flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
                        <X size={14} />
                    </button>
                </DrawerClose>
            </div>

            {/* ── Info hint ── */}
            <div className="mx-4 mt-3 shrink-0 rounded-md bg-muted/50 px-3 py-2 text-xs text-muted-foreground leading-relaxed">
                {isChoosing
                    ? "These are set when you import the fretboard. You can still change them afterwards."
                    : "Each change triggers a full parametric recalculation — responses may take a moment."}
            </div>

            {/* ── Error banner ── */}
            {error && (
                <div className="mx-4 mt-3 shrink-0 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive flex items-center gap-2">
                    <AlertCircle size={12} className="shrink-0" />
                    <span className="flex-1">{error}</span>
                    <button onClick={() => setError(null)} className="shrink-0 hover:opacity-70">
                        <X size={11} />
                    </button>
                </div>
            )}

            {/* ── Toggle list ── */}
            <div className="flex-1 px-3 pt-3 pb-3 space-y-1">
                {!isChoosing && loading && groups.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-16 gap-3">
                        <RefreshCw size={18} className="animate-spin text-muted-foreground/50" />
                        <p className="text-xs text-muted-foreground/60">Loading...</p>
                    </div>
                ) : (
                    TOGGLE_ITEMS.map(item => {
                        const { key, suppressed } = resolveGroupState(item.name)
                        const isApplying = key ? applyingGroups.has(key) : false
                        const isActive = key ? !suppressed : false

                        return (
                            <div
                                key={item.name}
                                className="flex items-center gap-3 px-2 py-2.5 rounded-lg hover:bg-muted/40 transition-colors"
                            >
                                <span className={[
                                    "flex-1 text-xs font-medium",
                                    !key ? "text-muted-foreground/40" : isActive ? "text-foreground" : "text-muted-foreground",
                                ].join(" ")}>
                                    {item.label}
                                </span>
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <button
                                            onClick={() => handleToggle(item)}
                                            disabled={isApplying || !key}
                                            className={[
                                                "flex items-center justify-center rounded-md transition-all duration-200 shrink-0 w-8 h-7",
                                                isApplying ? "opacity-40 cursor-wait" : !key ? "opacity-30" : "cursor-pointer",
                                                isActive
                                                    ? "text-emerald-500 dark:text-emerald-400 hover:bg-emerald-500/10"
                                                    : "text-muted-foreground/40 hover:bg-accent hover:text-muted-foreground",
                                            ].join(" ")}
                                        >
                                            {isApplying
                                                ? <RefreshCw size={12} className="animate-spin" />
                                                : isActive ? <ToggleRight size={15} /> : <ToggleLeft size={15} />
                                            }
                                        </button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        {!key ? "Group not found" : isActive ? "Suppress group" : "Enable group"}
                                    </TooltipContent>
                                </Tooltip>
                            </div>
                        )
                    })
                )}
            </div>

            {/* ── Action buttons ── */}
            <div className="px-4 py-2.5 border-t border-border shrink-0 flex flex-col gap-1.5">
                {ACTION_BUTTONS.map(btn => {
                    const isLoading = actionLoading[btn.id] ?? false
                    const Icon = btn.icon
                    return (
                        <button
                            key={btn.id}
                            onClick={() => handleActionButton(btn)}
                            disabled={isLoading}
                            className={[
                                "w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-all duration-200",
                                isLoading
                                    ? "opacity-50 cursor-wait bg-muted text-muted-foreground"
                                    : "bg-muted hover:bg-accent text-foreground cursor-pointer",
                            ].join(" ")}
                        >
                            {isLoading ? <RefreshCw size={13} className="animate-spin" /> : <Icon size={13} />}
                            <span>{btn.label}: <strong>{btn.states[buttonIndex(btn)]}</strong></span>
                        </button>
                    )
                })}
            </div>
        </div>
    )

    return (
        <Tooltip>
            <Drawer open={isOpen} onOpenChange={handleOpenChange} direction="right">
                <TooltipTrigger asChild>
                    <DrawerTrigger asChild>
                        <Button
                            variant="outline"
                            size="sm"
                            className={`gap-2 ${choiceCount > 0 ? "ring-2 ring-amber-400" : ""}`}
                        >
                            <Layers size={14} />
                            <span className="hidden sm:inline">Options</span>
                        </Button>
                    </DrawerTrigger>
                </TooltipTrigger>
                <DrawerContent className="flex flex-col w-[360px] p-0">
                    {drawerContent}
                </DrawerContent>
            </Drawer>
            <TooltipContent>Customization Options</TooltipContent>
        </Tooltip>
    )
}
