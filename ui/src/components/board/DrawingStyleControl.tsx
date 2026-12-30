import { SegmentedControl, type Segment } from "@/components/SegmentedControl"
import { useDrawingStyle, type DrawingStyle } from "@/hooks/useDrawingStyle"

const STYLES: Segment<DrawingStyle>[] = [
  { value: "detailed", label: "Detailed", hint: "Draw fretboards in wood, metal and pearl" },
  { value: "plain", label: "Plain", hint: "Draw fretboards as flat shapes" },
]

/** Chooses how fretboards are drawn, on every page. */
export function DrawingStyleControl() {
  const { style, setStyle } = useDrawingStyle()
  return <SegmentedControl label="Fretboard drawings" segments={STYLES} value={style} onChange={setStyle} />
}
