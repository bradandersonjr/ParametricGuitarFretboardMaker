import { ScrollArea } from "@/components/ui/scroll-area"

export function ChangelogPage() {
  return (
    <div className="flex flex-col flex-1 min-h-0">
      <header className="px-4 py-3 border-b border-border shrink-0">
        <h1 className="text-sm font-bold tracking-tight font-heading">Changelog</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Version history and recent updates.
        </p>
      </header>

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-6">

          {/* Version 0.3.3 */}
          <div>
            <div className="flex items-baseline gap-2 mb-2">
              <h2 className="text-sm font-semibold font-heading">v0.3.3</h2>
              <span className="text-xs text-muted-foreground">Current</span>
            </div>
            <p className="text-xs text-muted-foreground mb-2">Shows when Fusion is working, plus fixes for Reports, Options, and importing</p>
            <ul className="text-xs text-muted-foreground space-y-1 ml-4 list-disc list-inside">
              <li>A message now shows while Fusion is rebuilding, and closes once it is responding again</li>
              <li>Changes that could not be applied can be reported on GitHub with one button</li>
              <li>Settings that don't change the model now say so, and a checkbox hides them</li>
              <li>Reports: copy the fret table into a spreadsheet with one button</li>
              <li>The palette remembers which sections are collapsed</li>
              <li>Clicking a setting's name puts the cursor in its value, and some settings have tips</li>
              <li>Applying several changes at once is faster: they now share one rebuild</li>
              <li>Switching the radius to or from Flat now takes a few seconds instead of up to 50</li>
              <li>Fixed: updating the add-in deleted saved templates. They are now kept outside its folder</li>
              <li>Fixed: saving a template could replace another one without asking</li>
              <li>Fixed: a template loaded after changing the document's units was ignored</li>
              <li>Fixed: the built-in presets made the nut too narrow</li>
              <li>Fixed: Reports left out changes that were not applied yet</li>
              <li>Fixed: Fretboard length in Reports was the distance to the last fret. Both lengths are now listed</li>
              <li>Fixed: the palette did not come back when you returned to its document</li>
              <li>Fixed: "Update available" could appear with nothing to download</li>
              <li>Neutral Fret and Fall-away Fret now go up to 24, like Fret Count</li>
              <li>Fret Markers and Fall-away are now next to the other fret sections</li>
              <li>Fixed: Nut Length did nothing. It now sets the width of the fretboard at the nut</li>
              <li>Fixed: templates and share strings left out changes that were not applied yet</li>
              <li>Fixed: templates and share strings were not converted between millimeters and inches</li>
              <li>Fixed: a setting given a formula in Fusion showed the default value instead of its own</li>
              <li>Fixed: a newly opened palette showed default values, in inches, instead of the design's</li>
              <li>Fixed: Reports listed the wrong treble-side fret positions in Single Scale</li>
              <li>Fixed: blank thickness and nut spacing rows in Reports</li>
              <li>Fixed: Markers, Zero Fret, Blind Frets, and Heel Curve buttons now show what the design contains</li>
              <li>Fixed: importing did nothing in a design that already had user parameters</li>
              <li>Fixed: the palette closed itself when importing a fretboard</li>
              <li>Changes that could not be applied are now listed on the Parameters page</li>
              <li>Fixed: a design opened in Flat could not be switched back to Compound or Straight</li>
              <li>Fixed: unsaved designs shared remembered radius and heel curve values</li>
              <li>Fixed: Open Templates Folder did nothing on a Mac</li>
              <li>Fixed: the palette used the wrong font without a network connection</li>
            </ul>
          </div>

          {/* Version 0.3.2 */}
          <div>
            <div className="flex items-baseline gap-2 mb-2">
              <h2 className="text-sm font-semibold font-heading">v0.3.2</h2>
              <span className="text-xs text-muted-foreground">2026-08-23</span>
            </div>
            <p className="text-xs text-muted-foreground mb-2">Follows Fusion's UI theme</p>
            <ul className="text-xs text-muted-foreground space-y-1 ml-4 list-disc list-inside">
              <li>The palette now matches Fusion's theme: Light Gray, Dark Blue, and the hidden Dark Gray</li>
              <li>Colors are read from Fusion's own theme files, so a docked palette matches the panels beside it</li>
              <li>Fixed: Dark Gray rendered as Dark Blue</li>
              <li>Fixed: a grey box below the scrollbar thumb in every theme</li>
            </ul>
          </div>

          {/* Version 0.3.1 */}
          <div>
            <div className="flex items-baseline gap-2 mb-2">
              <h2 className="text-sm font-semibold font-heading">v0.3.1</h2>
              <span className="text-xs text-muted-foreground">2026-03-08</span>
            </div>
            <p className="text-xs text-muted-foreground mb-2">Expanded parameter limits for more instrument types</p>
            <ul className="text-xs text-muted-foreground space-y-1 ml-4 list-disc list-inside">
              <li>FretCount minimum reduced to 4 (supports ukuleles, mandolins, travel guitars)</li>
              <li>StringCount expanded to 1–18 (ukulele, bass, extended-range, harp guitars)</li>
              <li>Scale length range expanded: 10–45 in (ukulele through long-scale bass)</li>
              <li>String gauge maximum doubled to 0.2 in for heavy bass strings</li>
              <li>Nut, saddle, neck, headstock, and body dimensions expanded throughout</li>
            </ul>
          </div>

          {/* Version 0.3.0 */}
          <div>
            <div className="flex items-baseline gap-2 mb-2">
              <h2 className="text-sm font-semibold font-heading">v0.3.0</h2>
              <span className="text-xs text-muted-foreground">2026-03-07</span>
            </div>
            <p className="text-xs text-muted-foreground mb-2">Options drawer, toggles, and user preferences</p>
            <ul className="text-xs text-muted-foreground space-y-1 ml-4 list-disc list-inside">
              <li>Customization Options drawer: toggle Fret Slot Cuts, Nut Slot, Fret Markers, and Heel Curve Fillet</li>
              <li>Zero Fret, Blind Frets, and Heel Curve action buttons</li>
              <li>Fret marker style switch: Circles or Offset hole positions</li>
              <li>Radius mode redesigned as three independent buttons: Compound, Straight, Flat</li>
              <li>Draggable group reordering in the Parameters page</li>
              <li>Persistent user preferences synced between Python backend and UI</li>
              <li>Beta disclaimer "Don't show again" checkbox, version-aware</li>
              <li>CSV template import infrastructure (Coming Soon)</li>
            </ul>
          </div>

          {/* Version 0.2.0 */}
          <div>
            <div className="flex items-baseline gap-2 mb-2">
              <h2 className="text-sm font-semibold font-heading">v0.2.0</h2>
              <span className="text-xs text-muted-foreground">2026-02-17</span>
            </div>
            <p className="text-xs text-muted-foreground mb-2">Units, validation, and custom categories</p>
            <ul className="text-xs text-muted-foreground space-y-1 ml-4 list-disc list-inside">
              <li>Unified imperial/metric unit system with schema-stored dual values</li>
              <li>Input validation with min/max limits enforced in UI and backend</li>
              <li>Custom parameter categories: create, delete, and assign user-defined groups</li>
              <li>Auto-apply new parameters immediately on creation</li>
              <li>Batched undo/redo treats entire edits as single actions</li>
              <li>History popover on undo/redo buttons showing past/future changes</li>
              <li>Unit indicator badge and fretboard detection indicator</li>
              <li>Unified preset files with dual imperial/metric values</li>
              <li>Smart template loading with unit-correct value selection</li>
              <li>Added a Share page to easily share designs with others via a text string</li>
            </ul>
          </div>

          {/* Version 0.1.0 */}
          <div>
            <div className="flex items-baseline gap-2 mb-2">
              <h2 className="text-sm font-semibold font-heading">v0.1.0</h2>
              <span className="text-xs text-muted-foreground">2026-02-13</span>
            </div>
            <p className="text-xs text-muted-foreground mb-2">Initial release</p>
            <ul className="text-xs text-muted-foreground space-y-1 ml-4 list-disc list-inside">
              <li>Parameter configuration interface with grouped controls</li>
              <li>Apply parameters directly to a live Autodesk Fusion design</li>
              <li>Undo/redo support and parameter search</li>
              <li>Reports page with detailed fretboard specifications</li>
              <li>Templates system for saving and loading user presets</li>
              <li>Timeline panel to view and toggle feature suppression in Fusion</li>
              <li>Fingerprint system to identify designs created by this add-in</li>
              <li>Responsive sidebar navigation</li>
              <li>Community and Support pages</li>
            </ul>
          </div>

        </div>
      </ScrollArea>
    </div>
  )
}
