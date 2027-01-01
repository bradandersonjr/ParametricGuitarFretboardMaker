import { PageHeader } from "@/components/page/PageHeader"
import { TopicPages, type Topic } from "@/components/page/TopicPages"
import { openUrl } from "@/lib/fusion-bridge"

const TEXT = "text-xs text-muted-foreground wide:max-w-[900px] wide:text-[15px] wide:leading-relaxed"
/** Short entries, each with a name. Beside each other in the studio view. */
const ENTRIES = "space-y-3 text-xs text-muted-foreground wide:grid wide:grid-cols-2 wide:gap-x-12 wide:gap-y-6 wide:space-y-0 wide:text-sm wide:leading-relaxed fullwidth:grid-cols-3"

const TOPICS: Topic[] = [
  {
    title: "Getting Started",
    content: (
      <div className={`space-y-2 wide:space-y-4 ${TEXT}`}>
        <p>
          Parametric Guitar: Fretboard Maker lets you design custom guitar fretboards
          directly in Autodesk Fusion with precise parameter control.
        </p>
        <ol className="list-decimal list-inside space-y-1 ml-2 wide:list-outside wide:ml-5 wide:space-y-2.5">
          <li>Open the add-in from the Fusion toolbar</li>
          <li>Load a preset from the Templates page, or start from the default values</li>
          <li>Adjust the values on the Parameters page. The preview follows as you type</li>
          <li>Click Options to choose slots, markers, Zero Fret, Blind Frets and Heel Curve</li>
          <li>Click "Import &amp; Apply" to open the fretboard in a new document. If you changed nothing, the button says "Quick-Load Default"</li>
          <li>Keep adjusting, and click "Apply" to update the model</li>
          <li>Find every measurement on the Reports page</li>
        </ol>
      </div>
    ),
  },
  {
    title: "Parameters",
    content: (
      <div className={ENTRIES}>
        <div>
          <p className="font-medium text-foreground mb-1 wide:text-base wide:font-semibold">Scale Length</p>
          <p>Distance from nut to bridge. Standard is 25.5" (bass side). Directly affects fret spacing and intonation across the neck.</p>
        </div>
        <div>
          <p className="font-medium text-foreground mb-1 wide:text-base wide:font-semibold">Fret Count</p>
          <p>Total number of frets. Standard guitars have 20–24 frets. The maximum is 24.</p>
        </div>
        <div>
          <p className="font-medium text-foreground mb-1 wide:text-base wide:font-semibold">String Count</p>
          <p>Number of strings. 6-string is standard; 7- and 8-string extend the lower range.</p>
        </div>
        <div>
          <p className="font-medium text-foreground mb-1 wide:text-base wide:font-semibold">Multi-Scale</p>
          <p>Set independent scale lengths for the bass and treble sides. Improves intonation and ergonomics on extended-range instruments. The Neutral Fret determines where the fret runs perpendicular to the strings.</p>
        </div>
        <div>
          <p className="font-medium text-foreground mb-1 wide:text-base wide:font-semibold">Palette Size</p>
          <p>The three buttons at the top right switch the palette between Compact, Full and Studio. You can also drag its edges. Each size is remembered, along with where the palette is docked. If Fusion won't resize it while it is docked, drag its title bar to undock it first.</p>
        </div>
        <div>
          <p className="font-medium text-foreground mb-1 wide:text-base wide:font-semibold">Preview</p>
          <p>A drawing of the fretboard from above that follows the values as you type, before you apply them. It lies as in Fusion's Top view, with the nut on the right and the bass side up. Detailed draws it in wood, metal and pearl, and Plain as flat shapes. That goes for every page, and neither changes the model. It also follows the Options panel, both what you pick before importing and what the design has afterwards. Click its title to hide it.</p>
        </div>
        <div>
          <p className="font-medium text-foreground mb-1 wide:text-base wide:font-semibold">Strings</p>
          <p>A dropdown in the Studio view that picks the strings in the Detailed drawings: nickel for electric guitars and basses, bronze for acoustics, or nylon for classical guitars and ukuleles. The other palette sizes draw the same strings. Auto recognizes nylon from the gauges and scale length, and draws nickel otherwise, because an acoustic set can have the same gauges as an electric one. The model has no strings, so it doesn't change, but your choice is saved in the design when you click Apply. Templates and share strings include it too.</p>
        </div>
        <div>
          <p className="font-medium text-foreground mb-1 wide:text-base wide:font-semibold">Studio View</p>
          <p>Studio spreads the palette across the full width of the Fusion window and hides the browser and ViewCube. Choosing another size or closing the palette puts them back, along with the palette. Drag the bottom edge to see more of the model. </p>
          <p className="mt-2">A large fretboard is shown above the settings. Click the nut, a fret, a marker or the heel to list only its settings, or use the buttons below the drawing, where All brings back the rest. Point at a setting to see what it measures. Beside the settings, the end view cuts the board at the nut, a fret or the heel, following the pointer or the slider, and the close-up shows the slot there. The strings and the dashed frets and nut are not part of the model.</p>
        </div>
        <div>
          <p className="font-medium text-foreground mb-1 wide:text-base wide:font-semibold">Search &amp; Undo</p>
          <p>Use the search bar to filter parameters by name or description. Tick &ldquo;Only show settings that change the model&rdquo; for a shorter list. Point at a description that is cut off to read all of it. Undo and redo buttons track changes within the current session.</p>
        </div>
      </div>
    ),
  },
  {
    title: "Templates",
    content: (
      <div className={`space-y-2 wide:space-y-4 ${TEXT}`}>
        <p>
          The Templates page lets you save and load full parameter sets as named templates.
        </p>
        <ul className="list-disc list-inside space-y-1 ml-2 wide:list-outside wide:ml-5 wide:space-y-2.5">
          <li><span className="font-medium text-foreground">Presets</span> — Built-in read-only templates for electric, baritone, acoustic and classical guitars, 7- and 8-string multi-scale, 4- and 5-string basses, and tenor ukulele. They use typical dimensions, so check them against your own nut and bridge</li>
          <li><span className="font-medium text-foreground">User Templates</span> — Save your own parameter sets for reuse across different designs. Changes you haven't applied yet are included. If the name is already taken, you're asked before the old one is replaced</li>
          <li><span className="font-medium text-foreground">Load</span> — Loading a template replaces the values on the Parameters page. The model doesn't change until you click Apply there</li>
          <li><span className="font-medium text-foreground">Open Folder</span> — Access the templates folder directly to add, edit, or back up template files. It is separate from the add-in, so updating doesn't affect it</li>
        </ul>
      </div>
    ),
  },
  {
    title: "Reports",
    content: (
      <div className={`space-y-2 wide:space-y-4 ${TEXT}`}>
        <p>
          The Reports page shows calculated specs from the values on the Parameters page, including changes you haven't applied yet:
        </p>
        <ul className="list-disc list-inside space-y-1 ml-2 wide:list-outside wide:ml-5 wide:space-y-2.5">
          <li><span className="font-medium text-foreground">Frets</span> — For every fret, one set at a time: its position, the strings there, its slot and wire, and the radius and thickness of the board</li>
          <li><span className="font-medium text-foreground">Strings</span> — Each string's gauge and length, and where its nut slot goes, with equal spacing or with even gaps</li>
          <li><span className="font-medium text-foreground">Markers</span> — Where to drill each marker on the board and in its edge</li>
          <li><span className="font-medium text-foreground">Measurements</span> — Scale and bridge, nut, slots and fret wire, radius and thickness, board size, area and volume, and the rest of the guitar</li>
        </ul>
        <p>
          Copy table takes every column for every fret, and Copy report takes the whole page. Both paste into a spreadsheet as cells.
        </p>
        <p>Use the precision slider to control how many decimal places are shown (3–9).</p>
      </div>
    ),
  },
  {
    title: "Fretboard Radius",
    content: (
      <div className={`space-y-2 wide:space-y-4 ${TEXT}`}>
        <p>
          The Radius dropdown on the Parameters page controls how the fretboard curves from nut to heel.
        </p>
        <ul className="list-disc list-inside space-y-1 ml-2 wide:list-outside wide:ml-5 wide:space-y-2.5">
          <li><span className="font-medium text-foreground">Compound</span> — Independent radii at nut and heel (most flexible, allows curved transitions)</li>
          <li><span className="font-medium text-foreground">Straight</span> — Nut and heel radii are linked; heel follows nut value (classic two-point setup)</li>
          <li><span className="font-medium text-foreground">Flat</span> — Both radii become flat (10000" / 254000 mm, effectively no curve)</li>
        </ul>
        <p className="pt-2">
          When you change the radius mode, the inputs preview the new mode immediately. Your previous values are cached, so switching back to a previous mode restores those values. Changes are applied to Fusion when you click the Apply button.
        </p>
      </div>
    ),
  },
  {
    title: "Options Panel",
    content: (
      <div className={`space-y-2 wide:space-y-4 ${TEXT}`}>
        <p>
          The Options panel (accessible from the Parameters page) provides quick toggles for common fretboard features.
        </p>
        <ul className="list-disc list-inside space-y-1 ml-2 wide:list-outside wide:ml-5 wide:space-y-2.5">
          <li><span className="font-medium text-foreground">Fret Slot Cuts, Nut Slot, Fret Markers, Heel Curve Fillet</span> — Turn each of these on or off in the model. Off suppresses it in Fusion's timeline, so you can turn it back on later</li>
          <li><span className="font-medium text-foreground">Zero Fret</span> — Toggles the zero fret (open-string reference fret at the nut)</li>
          <li><span className="font-medium text-foreground">Blind Frets</span> — Toggles frets that don't extend all the way across the fretboard</li>
          <li><span className="font-medium text-foreground">Heel Curve</span> — Toggles a separate radius curve at the heel region for smoother transitions</li>
          <li><span className="font-medium text-foreground">Marker Holes</span> — Swap between marker hole position sets (Top-Circles or Top-Offset)</li>
        </ul>
        <p className="pt-2">
          Before you import a fretboard, your choices are kept and set as part of Import &amp; Apply. After that, each one applies to the Fusion design as soon as you click it.
        </p>
      </div>
    ),
  },
  {
    title: "Opening a Design",
    content: (
      <div className={`space-y-2 wide:space-y-4 ${TEXT}`}>
        <p>
          A fretboard made with this add-in has a parameter called FretboardFingerPrint, which is how the palette recognizes it. Leave it in the design.
        </p>
        <ul className="list-disc list-inside space-y-1 ml-2 wide:list-outside wide:ml-5 wide:space-y-2.5">
          <li>In a design that has it, the palette shows the design's own values, and Apply updates the model</li>
          <li>In a design without a fretboard, it starts from the default values. Import &amp; Apply opens the fretboard in a new document and leaves the design you had open as it was. A design that was still empty is closed</li>
          <li>The reset button next to Apply drops the changes you haven't applied yet. It does not change the model</li>
        </ul>
      </div>
    ),
  },
  {
    title: "Troubleshooting",
    content: (
      <div className={ENTRIES}>
        <div>
          <p className="font-medium text-foreground mb-1 wide:text-base wide:font-semibold">"Connecting..." status persists</p>
          <p>Ensure Fusion is running and the add-in is properly installed. Try closing and reopening the palette from the Fusion toolbar.</p>
        </div>
        <div>
          <p className="font-medium text-foreground mb-1 wide:text-base wide:font-semibold">Parameters won't apply</p>
          <p>Make sure all values are within their ranges. The button says so when one is not. If Fusion refuses a change, it is listed at the top of the Parameters page, with a button to report it.</p>
        </div>
        <div>
          <p className="font-medium text-foreground mb-1 wide:text-base wide:font-semibold">Unexpected fret spacing</p>
          <p>Verify your scale length is correct. Fret positions use 12-TET (equal temperament) math and require an accurate scale length.</p>
        </div>
        <div>
          <p className="font-medium text-foreground mb-1 wide:text-base wide:font-semibold">Radius mode values disappeared</p>
          <p>When you switch the radius, for example from Compound to Flat, the design remembers the values you had. Switch back and click Apply to restore them.</p>
        </div>
      </div>
    ),
  },
  {
    title: "Tips",
    content: (
      <div className={`space-y-2 wide:space-y-4 ${TEXT}`}>
        <ul className="list-disc list-inside space-y-1 ml-2 wide:list-outside wide:ml-5 wide:space-y-2.5">
          <li>Save your current parameters as a user template before experimenting with new values</li>
          <li>Multi-scale designs improve intonation and ergonomics, especially for extended-range guitars</li>
          <li>Use the Reports page to verify fret positions before committing to a build</li>
          <li>Turn off Fret Slot Cuts or Fret Markers in the Options panel to see the fretboard without them</li>
        </ul>
      </div>
    ),
  },
  {
    title: "Resources",
    content: (
      <div className="space-y-2 text-xs wide:max-w-md wide:space-y-3 wide:text-[15px]">
        <button
          onClick={() => openUrl("https://github.com/bradandersonjr/ParametricGuitarFretboardMaker")}
          className="block w-full text-left px-3 py-2 rounded border border-border hover:bg-muted transition-colors text-primary hover:text-primary/80 wide:rounded-lg wide:px-4 wide:py-3 wide:text-foreground"
        >
          → View on GitHub
        </button>
        <button
          onClick={() => openUrl("https://github.com/bradandersonjr/ParametricGuitarFretboardMaker/issues")}
          className="block w-full text-left px-3 py-2 rounded border border-border hover:bg-muted transition-colors text-primary hover:text-primary/80 wide:rounded-lg wide:px-4 wide:py-3 wide:text-foreground"
        >
          → Report an Issue
        </button>
      </div>
    ),
  },
]

export function HelpPage() {
  return (
    <div className="flex flex-col flex-1 min-h-0">
      <PageHeader title="Help & Support" description="Get help using Parametric Guitar: Fretboard Maker." />
      <TopicPages topics={TOPICS} label="Help topics" />
    </div>
  )
}
