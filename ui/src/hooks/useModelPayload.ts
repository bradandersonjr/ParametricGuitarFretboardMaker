import { useEffect, useState } from "react"
import { onMessageFromPython, sendToPython, signalReady } from "@/lib/fusion-bridge"
import { withRealNutLength } from "@/lib/nut-length"
import type { ModelPayload, OptionStates, TemplateListPayload } from "@/types"

export function useModelPayload() {
  const [payload, setPayload] = useState<ModelPayload | null>(null)
  const [connected, setConnected] = useState(false)
  const [templateList, setTemplateList] = useState<TemplateListPayload | null>(null)
  // Null until the design has reported them, and for one without a fretboard
  const [optionStates, setOptionStates] = useState<OptionStates | null>(null)

  useEffect(() => {
    onMessageFromPython((action, dataJson) => {
      if (action === "PUSH_MODEL_STATE") {
        try {
          const data: ModelPayload = JSON.parse(dataJson)
          setPayload(withRealNutLength(data))
          // A template or share string says nothing about the design's options
          if (data.optionStates || data.mode === "initial") setOptionStates(data.optionStates ?? null)
          setConnected(true)
        } catch (e) {
          console.error("[useModelPayload] parse error:", e)
        }
      } else if (action === "PUSH_GROUP_STATES") {
        try {
          setOptionStates(JSON.parse(dataJson))
        } catch (e) {
          console.error("[useModelPayload] option states parse error:", e)
        }
      } else if (action === "PUSH_TEMPLATES") {
        try {
          const data: TemplateListPayload = JSON.parse(dataJson)
          setTemplateList(data)
        } catch {
          // Silently ignore malformed payloads
        }
      }
    })
    signalReady()
  }, [])

  function refreshPayload() {
    sendToPython("GET_MODEL_STATE")
  }

  return { payload, connected, refreshPayload, templateList, optionStates }
}
