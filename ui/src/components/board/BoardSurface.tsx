import { useId, type ReactNode } from "react"
import { useDrawingStyle } from "@/hooks/useDrawingStyle"
import { fretSlots, type FretboardShape, type Point } from "@/lib/fretboard-shape"
import type { DrawnString, StringFinish } from "@/lib/string-type"

// The materials are the same in every theme, as they would be on a bench. The
// model has no wood or strings; they are only drawn.
const ROSEWOOD = { edge: "#38211a", side: "#573527", middle: "#6f4735" }
const GRAIN = { dark: "#22110b", light: "#a06f54" }
const FRET = { shade: "#75777a", metal: "#b4b7b9", shine: "#eeece6" }
/** Steel is a plain string. Silver is a winding, of nickel or silver-plated. */
const STRINGS: Record<StringFinish, { color: string; opacity?: number }> = {
  steel: { color: "#dfe2e4" },
  silver: { color: "#bcc0c3" },
  bronze: { color: "#cfa877" },
  nylon: { color: "#fbf5e6", opacity: 0.84 },
}

interface BoardSurfaceProps {
  shape: FretboardShape
  /** The first is string 1, the thinnest */
  strings: DrawnString[]
  crownWidth: number
  /** Pixels per document unit */
  scale: number
  toX: (x: number) => number
  toY: (y: number) => number
  /** Drawn on the board and cut off at its edges */
  children?: ReactNode
}

/** A fretboard in the chosen style, inside an svg that places it in pixels. */
export function BoardSurface(props: BoardSurfaceProps) {
  const { style } = useDrawingStyle()
  return style === "plain" ? <PlainBoard {...props} /> : <DetailedBoard {...props} />
}

const pathMaker = ({ toX, toY }: BoardSurfaceProps) => (points: Point[], dx = 0, dy = 0) =>
  `M${points.map((p) => `${(toX(p.x) + dx).toFixed(2)} ${(toY(p.y) + dy).toFixed(2)}`).join("L")}`

/** Flat shapes in the theme's colors. */
function PlainBoard(props: BoardSurfaceProps) {
  const { shape, scale, toX, toY, children } = props
  const id = useId()
  const open = pathMaker(props)
  const outline = `${open(shape.outline)}Z`
  // Thinner on a small board, whose lines would otherwise fill it
  const line = Math.min(Math.max(shape.nutWidth * scale * 0.025, 0.6), 1.5)

  return (
    <>
      <clipPath id={id}><path d={outline} /></clipPath>
      <path d={outline} className="fill-primary/40" />
      <g clipPath={`url(#${id})`} fill="none">
        {shape.nut.length > 0 && <path d={`${open(shape.nut)}Z`} className="fill-foreground/60" />}
        {shape.markers.map((marker, i) => (
          <circle key={i} cx={toX(marker.x)} cy={toY(marker.y)} r={Math.max((shape.markerDiameter / 2) * scale, 1)} className="fill-foreground/60" />
        ))}
        <path d={shape.strings.map((string) => open(string)).join("")} strokeWidth={Math.min(line, 1)} className="stroke-foreground/30" />
        <path d={fretSlots(shape).map((fret) => open(fret)).join("")} strokeWidth={line} className="stroke-foreground/80" />
        {children}
      </g>
      <path d={outline} fill="none" strokeWidth={Math.min(line, 1)} className="pointer-events-none stroke-foreground/80" />
    </>
  )
}

/** As it looks when built. */
function DetailedBoard(props: BoardSurfaceProps) {
  const { shape, strings, crownWidth, scale, toX, toY, children } = props
  const id = useId()
  const ref = (name: string) => `url(#${id}${name})`
  const open = pathMaker(props)
  const outline = `${open(shape.outline)}Z`

  const crown = Math.max(crownWidth * scale, 1.1)
  const frets = fretSlots(shape).map((fret) => open(fret)).join("")
  const markerRadius = Math.max((shape.markerDiameter / 2) * scale, 1)

  return (
    <>
      <defs>
        <clipPath id={`${id}board`}><path d={outline} /></clipPath>
        {/* Lighter along the middle, as light falls on a curved board */}
        <linearGradient id={`${id}wood`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={ROSEWOOD.edge} />
          <stop offset="0.2" stopColor={ROSEWOOD.side} />
          <stop offset="0.45" stopColor={ROSEWOOD.middle} />
          <stop offset="0.75" stopColor={ROSEWOOD.side} />
          <stop offset="1" stopColor={ROSEWOOD.edge} />
        </linearGradient>
        <pattern id={`${id}grain`} width="420" height="64" patternUnits="userSpaceOnUse">
          <g fill="none" stroke={GRAIN.dark} strokeOpacity="0.45">
            <path d="M0 5C90 3 150 9 230 6S370 3 420 5" strokeWidth="0.8" />
            <path d="M0 17C70 20 190 14 260 18S380 19 420 17" strokeWidth="1.3" />
            <path d="M0 29C110 26 170 32 280 28S390 28 420 29" strokeWidth="0.7" />
            <path d="M0 43C80 46 200 39 270 44S360 45 420 43" strokeWidth="1.5" />
            <path d="M0 57C120 54 210 60 300 56S390 56 420 57" strokeWidth="0.9" />
          </g>
          <g fill="none" stroke={GRAIN.light} strokeOpacity="0.28">
            <path d="M0 11C100 14 180 8 250 12S380 13 420 11" strokeWidth="0.9" />
            <path d="M0 36C90 33 160 40 290 35S390 35 420 36" strokeWidth="1.1" />
            <path d="M0 50C130 53 200 47 260 51S370 51 420 50" strokeWidth="0.7" />
          </g>
        </pattern>
        <radialGradient id={`${id}pearl`} cx="0.35" cy="0.3" r="0.85">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.5" stopColor="#e4ebe8" />
          <stop offset="1" stopColor="#a5b6b7" />
        </radialGradient>
        <linearGradient id={`${id}bone`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#cfc4a6" />
          <stop offset="0.45" stopColor="#f8f2e2" />
          <stop offset="1" stopColor="#d8ceb4" />
        </linearGradient>
      </defs>

      <path d={outline} fill={ref("wood")} style={{ filter: "drop-shadow(0 3px 4px rgb(0 0 0 / 0.4))" }} />
      <g clipPath={ref("board")} fill="none">
        <path d={outline} fill={ref("grain")} />
        {shape.markers.map((marker, i) => (
          <circle key={i} cx={toX(marker.x)} cy={toY(marker.y)} r={markerRadius} fill={ref("pearl")} stroke="#1b0e09" strokeOpacity="0.5" strokeWidth="0.75" />
        ))}
        <path d={fretSlots(shape).map((fret) => open(fret, -crown * 0.45, 0.5)).join("")} stroke="#000" strokeOpacity="0.4" strokeWidth={crown} />
        <path d={frets} stroke={FRET.shade} strokeWidth={crown} />
        <path d={frets} stroke={FRET.metal} strokeWidth={crown * 0.72} />
        <path d={frets} stroke={FRET.shine} strokeWidth={crown * 0.3} />
        {shape.nut.length > 0 && <path d={`${open(shape.nut)}Z`} fill={ref("bone")} />}
        {shape.strings.map((string, i) => {
          const { gauge, finish } = strings[shape.strings.length - 1 - i]
          const { color, opacity } = STRINGS[finish]
          const width = Math.max(gauge * scale, 0.55)
          return (
            <g key={i} strokeWidth={width}>
              <path d={open(string, 0, 0.8 + width * 0.5)} stroke="#000" strokeOpacity="0.35" />
              <path d={open(string)} stroke={color} strokeOpacity={opacity} />
            </g>
          )
        })}
        {children}
      </g>
      <path d={outline} fill="none" stroke="#160b07" strokeOpacity="0.75" className="pointer-events-none" />
    </>
  )
}
