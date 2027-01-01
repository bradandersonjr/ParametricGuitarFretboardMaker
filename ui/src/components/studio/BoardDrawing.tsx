import { BoardSurface } from "@/components/board/BoardSurface"
import { useDrawingStyle, type DrawingStyle } from "@/hooks/useDrawingStyle"
import type { FretboardDrawing } from "@/hooks/useFretboardDrawing"
import { useStudio } from "@/hooks/useStudio"
import { useWindowHeight } from "@/hooks/useWindowHeight"
import { heelArea, highlightFor, nutArea } from "@/lib/fretboard-highlight"
import type { PartId } from "@/lib/fretboard-parts"
import { fretSlots, MARKED_FRETS, type Point } from "@/lib/fretboard-shape"

// Drawn as the model lies in Fusion's Top view: nut on the right, bass side up.
// The strip below is the same board from the treble side, to the same scale.

const MARGIN_X = 4
/** Room above the board for the label of a setting */
const LABEL_ROOM = 24
/** Room below the board for the fret numbers */
const NUMBER_ROOM = 18
/** The most of the palette's height the board takes, when it has many strings */
const MAX_HEIGHT_SHARE = 0.3
/** The same in a palette too short to also show the settings, as when docked at the bottom */
const SHORT_HEIGHT = 600
const MAX_SHORT_HEIGHT_SHARE = 0.2
/** Between closer frets, only those with a marker are numbered */
const MIN_NUMBER_WIDTH = 15
/** In the 11 px labels. Every character of the font is as wide. */
const CHARACTER_WIDTH = 6.7

/** Off the board, over the background */
const LIT_LEADER = "stroke-sky-600 dark:stroke-sky-300"

/** The detailed board is dark wood in every theme, while the plain one has the theme's colors */
const COLORS: Record<DrawingStyle, Record<"litFill" | "litLine" | "litMarker" | "hoverFill" | "side" | "litSide" | "sideFrets", string>> = {
  detailed: {
    litFill: "fill-sky-400/45",
    litLine: "stroke-sky-300",
    litMarker: "fill-sky-300",
    hoverFill: "hover:fill-white/20",
    side: "stroke-black/60 fill-[#573527] hover:fill-[#6f4735]",
    litSide: "stroke-black/60 fill-sky-600 dark:fill-sky-400",
    sideFrets: "stroke-white/50",
  },
  plain: {
    litFill: "fill-sky-500/40 dark:fill-sky-400/40",
    litLine: "stroke-sky-600 dark:stroke-sky-300",
    litMarker: "fill-sky-600 dark:fill-sky-300",
    hoverFill: "hover:fill-foreground/15",
    side: "stroke-foreground/80 fill-primary/40 hover:fill-primary/60",
    litSide: "stroke-foreground/80 fill-sky-500/40 dark:fill-sky-400/40",
    sideFrets: "stroke-foreground/60",
  },
}

/** For the crowns, when the profile that has their width can't be worked out */
const USUAL_CROWN_SHARE = 0.05

/** The fretboard from above and from the side. Its parts can be clicked, which
 * the buttons and slider below it also do. */
export function BoardDrawing({ drawing, width, part, onPick, settingText, settingValue }: {
  drawing: FretboardDrawing
  width: number
  part: PartId | null
  onPick: (part: PartId, station: number) => void
  settingText: (name: string) => string
  settingValue: (name: string) => number | null
}) {
  const windowHeight = useWindowHeight()
  const { station, hoveredStation, setHoveredStation, setting } = useStudio()
  const { style } = useDrawingStyle()
  const colors = COLORS[style]
  const { shape, profile } = drawing
  const heelStation = shape.across.length
  // Listed even while their slots are switched off
  const fretNumbers = Array.from({ length: shape.fretCount }, (_, i) => i + 1)
  const shownStation = Math.min(hoveredStation ?? station, heelStation)

  // Everything is placed in pixels, so lines and text keep their size
  const xs = shape.outline.map((p) => p.x)
  const ys = shape.outline.map((p) => p.y)
  const maxX = Math.max(...xs)
  const maxY = Math.max(...ys)
  const boardLength = maxX - Math.min(...xs)
  const boardWidth = maxY - Math.min(...ys)
  const maxHeight = windowHeight * (windowHeight <= SHORT_HEIGHT ? MAX_SHORT_HEIGHT_SHARE : MAX_HEIGHT_SHARE)
  const scale = Math.min((width - 2 * MARGIN_X) / boardLength, maxHeight / boardWidth)
  const left = (width - boardLength * scale) / 2
  const bottom = LABEL_ROOM + boardWidth * scale
  const toX = (x: number) => left + (maxX - x) * scale
  const toY = (y: number) => LABEL_ROOM + (maxY - y) * scale
  const open = (points: Point[]) => `M${points.map((p) => `${toX(p.x).toFixed(2)} ${toY(p.y).toFixed(2)}`).join("L")}`
  const closed = (points: Point[]) => `${open(points)}Z`

  const stringLines = shape.strings.map(open).join("")
  const areas: { part: PartId; station: number; title: string; points: Point[] }[] = [
    { part: "nut", station: 0, title: "Nut", points: nutArea(shape) },
    ...fretNumbers.map((number) => {
      const [before, fret] = [shape.across[number - 1], shape.across[number]]
      return { part: "frets" as const, station: number, title: `Fret ${number}`, points: [before[0], fret[0], fret[1], before[1]] }
    }),
    { part: "heel", station: heelStation, title: "Heel", points: heelArea(shape) },
  ]

  const highlight = setting ? highlightFor(setting, settingValue(setting), shape) : null
  const label = highlight && setting ? settingText(setting) : ""
  const labelHalf = (label.length * CHARACTER_WIDTH) / 2

  const stripTop = bottom + NUMBER_ROOM
  const stripHeight = profile ? Math.max(profile.thickness * scale, 3) : 0
  const isBoardLit = part === "board" || setting === "FretboardThickness"

  return (
    <svg
      width={width}
      height={stripTop + stripHeight + 3}
      className="block select-none"
      role="img"
      aria-label={`Fretboard from above and from the side: ${shape.fretCount} frets, ${shape.strings.length} strings`}
      onMouseLeave={() => setHoveredStation(null)}
    >
      <BoardSurface
        shape={shape}
        strings={drawing.strings}
        crownWidth={profile?.crown.width ?? shape.nutWidth * USUAL_CROWN_SHARE}
        scale={scale}
        toX={toX}
        toY={toY}
      >
        {part === "strings" && <path d={stringLines} strokeWidth={2} className={colors.litLine} />}

        {areas.map((area) => {
          const isPicked = part === area.part && (part !== "frets" || station === area.station)
          return (
            <path
              key={area.station}
              d={closed(area.points)}
              className={`cursor-pointer ${isPicked ? colors.litFill : `fill-transparent ${colors.hoverFill}`}`}
              onClick={() => onPick(area.part, area.station)}
              onMouseEnter={() => setHoveredStation(area.station)}
            >
              <title>{area.title}</title>
            </path>
          )
        })}
        {shape.markers.map((marker, i) => {
          const fret = shape.markerFrets[i]
          const isLit = part === "markers" || highlight?.markers?.includes(marker)
          return (
            <circle
              key={i}
              cx={toX(marker.x)}
              cy={toY(marker.y)}
              r={(shape.markerDiameter / 2) * scale}
              strokeWidth={6}
              className={`cursor-pointer stroke-transparent ${isLit ? colors.litMarker : "fill-transparent hover:fill-sky-300/60"}`}
              onClick={() => onPick("markers", fret)}
              onMouseEnter={() => setHoveredStation(fret)}
            >
              <title>Markers</title>
            </circle>
          )
        })}

        <g className="pointer-events-none">
          {highlight?.areas?.map((area, i) => <path key={i} d={closed(area)} className={colors.litFill} />)}
          {highlight?.paths?.map((path, i) => (
            <path key={i} d={open(path)} strokeWidth={3} className={colors.litLine} />
          ))}
        </g>
      </BoardSurface>

      {highlight && (
        <g className="pointer-events-none">
          <path d={`M${toX(highlight.at.x)} ${LABEL_ROOM - 9}V${toY(highlight.at.y)}`} className={LIT_LEADER} />
          <text
            x={Math.min(Math.max(toX(highlight.at.x), labelHalf), width - labelHalf)}
            y={11}
            textAnchor="middle"
            className="fill-foreground text-[11px]"
          >
            {label}
          </text>
        </g>
      )}

      {fretNumbers.map((fret) => {
        const [from, to] = [toX(shape.across[fret - 1][1].x), toX(shape.across[fret][1].x)]
        const isShown = fret === shownStation
        if (from - to < MIN_NUMBER_WIDTH && !MARKED_FRETS.includes(fret) && !isShown) return null
        return (
          <text
            key={fret}
            x={(from + to) / 2}
            y={bottom + 12}
            textAnchor="middle"
            className={`pointer-events-none text-[10px] ${isShown ? "fill-foreground font-bold" : "fill-muted-foreground"}`}
          >
            {fret}
          </text>
        )
      })}

      {profile && (
        <g className="cursor-pointer" onClick={() => onPick("board", station)}>
          <title>Board, from the side</title>
          <rect
            x={left}
            y={stripTop}
            width={boardLength * scale}
            height={stripHeight}
            className={isBoardLit ? colors.litSide : colors.side}
          />
          <path
            d={fretSlots(shape).map(([, treble]) => {
              const top = stripTop + stripHeight * (1 - profile.surfaceAt(treble) / profile.thickness)
              return `M${toX(treble.x).toFixed(2)} ${top.toFixed(2)}v${(profile.fretSlot.depth * scale).toFixed(2)}`
            }).join("")}
            className={colors.sideFrets}
          />
        </g>
      )}
    </svg>
  )
}
