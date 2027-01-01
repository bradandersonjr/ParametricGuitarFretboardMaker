import { PageHeader } from "@/components/page/PageHeader"
import { TopicPages } from "@/components/page/TopicPages"

interface Release {
  version: string
  /** "Current" for the newest, a date for the rest */
  date: string
  summary: string
  /** A fix starts with "Fixed: " */
  changes: string[]
}

/** Newest first */
const RELEASES: Release[] = [
  {
    version: "v0.4.2",
    date: "Current",
    summary: "Each instrument is drawn with its own strings, in nickel, bronze, or nylon",
    changes: [
      "Strings setting in the Studio view: nickel, bronze, or nylon. Auto picks nickel or nylon from the gauges and scale length",
      "The strings are saved in the design when you apply, and in templates and share strings. The model doesn't change",
      "The sidebar opens with its names showing in the Studio view. Full shows the icons, and Compact hides it",
      "Fixed: the detailed drawings showed the wound strings of every instrument in bronze",
      "Fixed: the detailed drawings showed some plain third strings as wound",
      "Fixed: the sidebar's icons disappeared from a slightly narrower Full palette",
      "Fixed: the notice shown at startup had square corners in the same palette",
    ],
  },
  {
    version: "v0.4.1",
    date: "2026-12-31",
    summary: "The announcement at the top stays up to date, and its version opens this page",
    changes: [
      "The version in the announcement opens this page, or GitHub if it is newer than the one you have",
      "Fixed: the announcement could stay out of date until the add-in was restarted",
      "Fixed: after an update, an announcement from the previous version could show when GitHub couldn't be reached",
    ],
  },
  {
    version: "v0.4.0",
    date: "2026-12-30",
    summary: "Live preview, Studio view, full measurements in Reports, and ten more presets",
    changes: [
      "A drawing of the fretboard follows the values as you type, before you apply them",
      "Studio view: a large fretboard to click, an end view, and a close-up of the slots, across the width of the Fusion window",
      "Compact, Full and Studio palette sizes. Each is remembered, along with where the palette is docked",
      "Options can be picked before importing: slots, markers, Zero Fret, Blind Frets, and Heel Curve",
      "The drawings follow the Options panel, on every page",
      "Reports measures the whole fretboard, with nut slot and marker positions, bridge, taper, area, and volume",
      "Reports: copy every measurement into a spreadsheet with one button",
      "Ten more presets, 13 in all: 6-strings, baritone, 8-string, acoustic, classical, basses, and tenor ukulele",
      "Templates and Share show a picture of each fretboard",
      "Drawings can be detailed, in wood, metal and pearl, or plain",
      "More settings are in view at once, and every page fits every palette size",
      "A floating palette stays floating when it is closed and opened again",
      "Fixed: turning off Blind Frets blocked Apply",
      "Fixed: Blind Fret and Heel Curve Radius kept showing their old value after a change in the Options panel",
      "Fixed: the Parameters page was cut off in a narrow palette",
      "Fixed: Reports cut off numbers with many decimals in a narrow palette",
      "Fixed: Reports made the treble edge too long in multi-scale",
    ],
  },
  {
    version: "v0.3.3",
    date: "2026-12-30",
    summary: "Shows when Fusion is working, plus fixes for Reports, Options, and importing",
    changes: [
      "A message now shows while Fusion is rebuilding, and closes once it is responding again",
      "Changes that could not be applied can be reported on GitHub with one button",
      "Settings that don't change the model now say so, and a checkbox hides them",
      "Reports: copy the fret table into a spreadsheet with one button",
      "The palette remembers which sections are collapsed",
      "Clicking a setting's name puts the cursor in its value, and some settings have tips",
      "Applying several changes at once is faster: they now share one rebuild",
      "Switching the radius to or from Flat now takes a few seconds instead of up to 50",
      "Fixed: updating the add-in deleted saved templates. They are now kept outside its folder",
      "Fixed: saving a template could replace another one without asking",
      "Fixed: a template loaded after changing the document's units was ignored",
      "Fixed: the built-in presets made the nut too narrow",
      "Fixed: Reports left out changes that were not applied yet",
      "Fixed: Fretboard length in Reports was the distance to the last fret. Both lengths are now listed",
      "Fixed: the palette did not come back when you returned to its document",
      "Fixed: \"Update available\" could appear with nothing to download",
      "Neutral Fret and Fall-away Fret now go up to 24, like Fret Count",
      "Fret Markers and Fall-away are now next to the other fret sections",
      "Fixed: Nut Length did nothing. It now sets the width of the fretboard at the nut",
      "Fixed: templates and share strings left out changes that were not applied yet",
      "Fixed: templates and share strings were not converted between millimeters and inches",
      "Fixed: a setting given a formula in Fusion showed the default value instead of its own",
      "Fixed: a newly opened palette showed default values, in inches, instead of the design's",
      "Fixed: Reports listed the wrong treble-side fret positions in Single Scale",
      "Fixed: blank thickness and nut spacing rows in Reports",
      "Fixed: Markers, Zero Fret, Blind Frets, and Heel Curve buttons now show what the design contains",
      "Fixed: importing did nothing in a design that already had user parameters",
      "Fixed: the palette closed itself when importing a fretboard",
      "Changes that could not be applied are now listed on the Parameters page",
      "Fixed: a design opened in Flat could not be switched back to Compound or Straight",
      "Fixed: unsaved designs shared remembered radius and heel curve values",
      "Fixed: Open Templates Folder did nothing on a Mac",
      "Fixed: the palette used the wrong font without a network connection",
    ],
  },
  {
    version: "v0.3.2",
    date: "2026-08-23",
    summary: "Follows Fusion's UI theme",
    changes: [
      "The palette now matches Fusion's theme: Light Gray, Dark Blue, and the hidden Dark Gray",
      "Colors are read from Fusion's own theme files, so a docked palette matches the panels beside it",
      "Fixed: Dark Gray rendered as Dark Blue",
      "Fixed: a grey box below the scrollbar thumb in every theme",
    ],
  },
  {
    version: "v0.3.1",
    date: "2026-03-08",
    summary: "Expanded parameter limits for more instrument types",
    changes: [
      "FretCount minimum reduced to 4 (supports ukuleles, mandolins, travel guitars)",
      "StringCount expanded to 1–18 (ukulele, bass, extended-range, harp guitars)",
      "Scale length range expanded: 10–45 in (ukulele through long-scale bass)",
      "String gauge maximum doubled to 0.2 in for heavy bass strings",
      "Nut, saddle, neck, headstock, and body dimensions expanded throughout",
    ],
  },
  {
    version: "v0.3.0",
    date: "2026-03-07",
    summary: "Options drawer, toggles, and user preferences",
    changes: [
      "Customization Options drawer: toggle Fret Slot Cuts, Nut Slot, Fret Markers, and Heel Curve Fillet",
      "Zero Fret, Blind Frets, and Heel Curve action buttons",
      "Fret marker style switch: Circles or Offset hole positions",
      "Radius mode redesigned as three independent buttons: Compound, Straight, Flat",
      "Draggable group reordering in the Parameters page",
      "Persistent user preferences synced between Python backend and UI",
      "Beta disclaimer \"Don't show again\" checkbox, version-aware",
      "CSV template import infrastructure (Coming Soon)",
    ],
  },
  {
    version: "v0.2.0",
    date: "2026-02-17",
    summary: "Units, validation, and custom categories",
    changes: [
      "Unified imperial/metric unit system with schema-stored dual values",
      "Input validation with min/max limits enforced in UI and backend",
      "Custom parameter categories: create, delete, and assign user-defined groups",
      "Auto-apply new parameters immediately on creation",
      "Batched undo/redo treats entire edits as single actions",
      "History popover on undo/redo buttons showing past/future changes",
      "Unit indicator badge and fretboard detection indicator",
      "Unified preset files with dual imperial/metric values",
      "Smart template loading with unit-correct value selection",
      "Added a Share page to easily share designs with others via a text string",
    ],
  },
  {
    version: "v0.1.0",
    date: "2026-02-13",
    summary: "Initial release",
    changes: [
      "Parameter configuration interface with grouped controls",
      "Apply parameters directly to a live Autodesk Fusion design",
      "Undo/redo support and parameter search",
      "Reports page with detailed fretboard specifications",
      "Templates system for saving and loading user presets",
      "Timeline panel to view and toggle feature suppression in Fusion",
      "Fingerprint system to identify designs created by this add-in",
      "Responsive sidebar navigation",
      "Community and Support pages",
    ],
  },
]

const FIX = /^Fixed: /

function ChangeList({ title, changes }: { title: string; changes: string[] }) {
  if (changes.length === 0) return null
  return (
    <section>
      <h3 className="mb-2 border-b border-border pb-1.5 text-xs font-semibold wide:pb-2 wide:text-base">
        {title} <span className="font-normal text-muted-foreground">{changes.length}</span>
      </h3>
      <ul className="space-y-1.5 text-xs leading-relaxed text-muted-foreground wide:space-y-2 wide:text-sm">
        {changes.map((change) => (
          <li key={change} className="flex gap-2.5 wide:gap-3">
            <span aria-hidden className="mt-[7px] size-1.5 shrink-0 rounded-full bg-primary wide:mt-[9px]" />
            {change}
          </li>
        ))}
      </ul>
    </section>
  )
}

function ReleaseNotes({ summary, changes }: Release) {
  const fixes = changes.filter((change) => FIX.test(change)).map((change) => {
    const text = change.replace(FIX, "")
    return text[0].toUpperCase() + text.slice(1)
  })
  return (
    <>
      <p className="mb-3 text-xs text-muted-foreground wide:-mt-2 wide:mb-6 wide:text-base">{summary}</p>
      <div className="grid gap-x-12 gap-y-4 wide:gap-y-8 min-[1100px]:grid-cols-2">
        <ChangeList title="New and changed" changes={changes.filter((change) => !FIX.test(change))} />
        <ChangeList title="Fixed" changes={fixes} />
      </div>
    </>
  )
}

const TOPICS = RELEASES.map((release) => ({
  title: release.version,
  note: release.date,
  content: <ReleaseNotes {...release} />,
}))

export function ChangelogPage() {
  return (
    <div className="flex flex-col flex-1 min-h-0">
      <PageHeader title="Changelog" description="Version history and recent updates." />
      <TopicPages topics={TOPICS} label="Versions" />
    </div>
  )
}
