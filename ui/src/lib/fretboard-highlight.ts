import { crossing, middle, type FretboardShape, type Line, type Point } from "@/lib/fretboard-shape"

// What to light up on the drawing for each setting

export interface Highlight {
  areas?: Point[][]
  /** Open lines, drawn thick */
  paths?: Point[][]
  /** Centers of the markers to light up */
  markers?: Point[]
  /** Where the label points to. Its highest point, toward the bass side. */
  at: Point
}

/** The part of the outline between the last fret and the heel end. */
export function heelArea(shape: FretboardShape): Point[] {
  const [bass, treble] = shape.across[shape.across.length - 1]
  return [bass, ...shape.outline.slice(1, -1), treble]
}

export function nutArea(shape: FretboardShape): Point[] {
  return [shape.front[0], shape.across[0][0], shape.across[0][1], shape.front[1]]
}

/** What a setting measures as seen from above, or null if that can't be seen.
 *
 * That includes what is switched off in the options. */
export function highlightFor(setting: string, value: number | null, shape: FretboardShape): Highlight | null {
  const { across, strings, frets, heelEnd } = shape
  const bass = strings[0]
  const treble = strings[strings.length - 1]
  const nut = across[0]
  const lastFret = across[across.length - 1]
  const middleFret = across[Math.floor(across.length / 2)]
  /** From the edge to the outer string on each side, along a line across the board */
  const margins = (line: Line): Highlight => ({
    paths: [[line[0], crossing(line, bass)], [line[1], crossing(line, treble)]],
    at: line[0],
  })

  const gauge = setting.match(/^StringGauge(\d)$/)
  if (gauge) {
    // The first string is the thinnest, on the treble side
    const string = strings[strings.length - Number(gauge[1])]
    return string ? { paths: [string], at: crossing(string, middleFret) } : null
  }

  switch (setting) {
    case "FretCount":
      return { paths: [lastFret], at: lastFret[0] }
    case "NeutralFret": {
      const fret = across[value ?? -1]
      return fret ? { paths: [fret], at: fret[0] } : null
    }
    case "ScaleLengthBass":
      return { paths: [bass], at: crossing(bass, middleFret) }
    case "ScaleLengthTreb":
      return { paths: [treble], at: crossing(treble, middleFret) }
    case "StringCount":
    case "SaddleSpacing":
    case "StringAction":
      return { paths: strings, at: crossing(bass, setting === "SaddleSpacing" ? lastFret : middleFret) }
    case "NutSlotSpacing":
      return strings.length > 1 ? { paths: [[strings[0][0], strings[1][0]]], at: strings[0][0] } : null
    case "MarginNut":
      return margins(nut)
    case "MarginHeel":
      return margins(heelEnd)
    case "NutLength":
    case "NutRadius":
      return { paths: [nut], at: nut[0] }
    case "HeelRadius":
      return { paths: [heelEnd], at: heelEnd[0] }
    case "NutWidth":
    case "NutHeight":
    case "NutDepth":
    case "BlindNut":
      return shape.nut.length > 0 ? { areas: [shape.nut], at: middle(shape.nut[0], shape.nut[3]) } : null
    case "FretboardExtension":
      return { areas: [nutArea(shape)], at: middle(shape.front[0], nut[0]) }
    case "HeelExtension":
      return { areas: [heelArea(shape)], at: middle(lastFret[0], heelEnd[0]) }
    case "HeelCurveRadius":
      return { paths: [shape.heelCurve], at: shape.heelCurve[0] }
    case "HeelFillet":
      // Without a fillet each corner is a single point
      return shape.heelCorners[0].length > 1 ? { paths: shape.heelCorners, at: shape.heelCorners[0][0] } : null
    case "BlindFret":
      return frets.length > 0 ? {
        paths: frets.flatMap((slot, i) => [[across[i + 1][0], slot[0]], [slot[1], across[i + 1][1]]]),
        at: middleFret[0],
      } : null
    case "TangWidth":
    case "TangDepth":
    case "FretCrownWidth":
    case "FretCrownHeight":
      return frets.length > 0 ? { paths: frets, at: middleFret[0] } : null
    case "FretMarkerDiaTop":
    case "FretMarkerDepth":
      return shape.markers.length > 0 ? { markers: shape.markers, at: shape.markers[0] } : null
    case "FretMarkerOctaveSpacing":
      return shape.octaveMarkers.length > 0 ? { paths: shape.octaveMarkers, at: shape.octaveMarkers[0][0] } : null
    case "BindingInset":
      return { paths: [[...shape.outline, shape.outline[0]]], at: middleFret[0] }
    default:
      return null
  }
}
