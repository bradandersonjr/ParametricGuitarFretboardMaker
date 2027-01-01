# Changelog

All notable changes to Parametric Guitar Fretboard Maker will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.4.2] - 2026-12-31

### Added

- **Strings setting.** A dropdown in the Studio view picks nickel, bronze or
  nylon strings for the detailed drawings, which show them in every palette
  size. Auto recognizes nylon from the gauges and the scale length, and draws
  nickel otherwise. It is saved in the design when you apply, and in templates
  and share strings. The model does not change.

### Changed

- The sidebar opens with its names showing in the Studio view. Full still shows
  only the icons, and Compact hides it.

### Fixed

- The detailed drawings showed the wound strings of every instrument in bronze.
  Electric guitars and basses now have silver ones, and the classical guitar and
  ukulele have nylon.
- The detailed drawings showed some plain third strings as wound.
- The sidebar's icons disappeared from the Full palette when it was made slightly
  narrower. They now stay until it is under 600 px wide.
- The notice shown at startup had square corners in the same narrower palette.

## [0.4.1] - 2026-12-31

### Added

- The version in the announcement at the top opens the Changelog page. When it
  is newer than the installed add-in, it opens that release on GitHub instead.

### Fixed

- The announcement at the top could stay out of date until the add-in was
  restarted. It is now read from GitHub each time the palette opens, and after
  an update, an announcement saved by the previous version is no longer shown
  when GitHub can't be reached.

## [0.4.0] - 2026-12-30

### Added

- **Live preview.** A drawing of the fretboard at the top of the Parameters page
  follows the values as they are typed, before anything is applied. It shows the
  outline, nut, frets, strings and markers, with the width at the nut and heel
  and the overall length. It is worked out the way the template builds the
  model, and matches the solid saved in both templates to within 0.0001 in. It
  can be hidden, and stays hidden.
- **Reports measures the whole fretboard.** The fret table also has the string
  left to vibrate, string spacing, board width, slot length, fret wire, angle,
  radius, thickness and the wood left below each slot. New panels list where each
  nut slot goes, with equal spacing or with even gaps between the strings, where
  to drill every marker, and the bridge, nut, slots, fret wire, taper, area and
  volume. Copy report copies all of it for a spreadsheet. The figures were
  checked against the solid saved in both templates.
- **The drawings follow the Options panel.** Slots, nut, markers and heel fillet
  disappear when they are switched off, markers move to the Offset layout, a
  zero fret pushes the nut back, frets run to the edges without Blind Frets, and
  the heel is straight without Heel Curve. This works for options picked before
  importing and for those the design has, on every page with a drawing.
- **Compact, full and studio palette sizes.** Buttons at the top right resize the
  open palette. Each one pictures how much of the Fusion window it takes, can be
  changed by dragging the edges, and is remembered for the next time, as is where
  the palette is docked.
- **Studio view.** Studio spreads the palette across the full width of the Fusion
  window and hides the browser and ViewCube. Leaving it, closing the palette or
  stopping the add-in brings back what was showing. If Fusion closes first, that
  happens the next time a design is open. A large fretboard is shown at the top.
  Clicking the nut, a fret, a marker or the heel lists only the settings of that
  part, and pointing at a setting lights up what it measures. Next to the
  settings are an end view, cut at the nut, any fret or the heel, and a close-up
  of the slot there. They show the radius, thickness and depths, which can't be
  seen from above. The thickness and radius match the solid saved in both
  templates to within 0.001 in.
- **The drawings look like a fretboard.** They have wood, metal frets, pearl
  markers, a bone nut, and strings at their real thickness. A switch beside them
  draws them plain instead, as flat shapes, on every page. This is only a
  drawing: the model does not change.
- **Pages look the same in every palette size**, and are laid out to use the
  width of the Studio. Templates pictures each fretboard, all to the same scale
  and from the shortest scale length to the longest, below a picture of the open
  design. Reports has the fretboard above its fret table, and pointing at a fret
  picks it out in both. Share pictures a pasted design before it is imported.
  Help and the changelog show topics and versions to open from a list.
- **More room for the settings.** The rows above and around them take less space,
  so far more settings are in view at once. Long descriptions are cut short, and
  pointing at one shows all of it.
- **Ten more built-in presets**, 13 in all: 24.75" and 25" 6-strings, baritone,
  multi-scale 8-string, steel-string acoustic, classical, 5-string, multi-scale
  5-string and short-scale basses, and tenor ukulele. They are based on typical
  published dimensions.
- **Options can be picked before importing.** The Options button used to appear
  only once there was a fretboard. Slots, markers, Zero Fret, Blind Frets and
  Heel Curve can now be chosen first, and Import & Apply sets them along with
  the parameters. Reset clears them.

### Changed

- A floating palette stays floating when it is closed and opened again. It was
  docked on the left every time.
- In a short palette the whole Parameters page scrolls, with the preview kept in
  view. The fixed part at the top left little room for the settings.
- Share no longer calls the string encrypted. It is only encoded, so anyone who
  has it can read the settings.

### Fixed

- **Turning off Blind Frets blocked Apply.** The option sets Blind Fret to
  -0.0625 in. When the palette next read the design, it took that for a value
  out of range and refused to apply anything. The setting is now hidden while
  the option is off, as Heel Curve Radius already was.
- Blind Fret and Heel Curve Radius kept showing their old value after a button in
  the Options panel changed them, until the palette read the design again.
- **The Parameters page did not fit a narrow palette.** Labels were cut off and
  the sections ran past the edge.
- Reports cut off numbers in a narrow palette when set to many decimals. The fret
  table now scrolls sideways.
- **Nut to heel end (treble) in Reports was too long in multi-scale.** It used a
  length that the template stores but never uses. The heel is parallel to the
  last fret and starts from the bass edge, so the default fretboard's treble
  edge is 18.861 in long, not 19.
- Help described an offer to reset parameters that the palette does not make. It
  now explains what Import & Apply does and how a fretboard is recognized.

## [0.3.3] - 2026-12-30

### Added

- **The palette says when Fusion is working.** Fusion freezes while it rebuilds
  the model, and nothing showed that a change was still under way. A message
  now appears before the work starts and says what it is, with a step count
  when there is more than one step. It closes once the work has ended and
  Fusion is responding again, then shows how long it took. There is no
  percentage or moving bar: Fusion does not report progress within a rebuild,
  and the palette cannot redraw until the rebuild ends. The mouse pointer turns
  into the busy cursor over the message, which the system draws itself.
- **Report on GitHub.** The "Some changes were not applied" message has a button
  that opens a new GitHub issue in the browser, with the errors, versions, units
  and attempted changes filled in. Nothing is sent until the user submits it.
  Document and folder names are left out, because reports are public.
- **Settings that don't change the model say so.** 24 of the 55 settings, such as
  Nut Height, the headstock and body sizes, and the string gauges, are not used
  by the fretboard template. They now carry a "Doesn't change the model" label.
  A setting used in the open design, by a sketch of your own for example, does
  not get the label. A checkbox under the search bar hides them. Search still
  finds them, and one with a change waiting to be applied stays in view.
- **Copy table** in Reports copies the fret positions, ready to paste into a
  spreadsheet.
- Tips next to eight of the General settings. They were already written, but
  never shown.
- **Nut to heel end** in Reports: the length of the fretboard's edge, with the
  rounding and Heel Extension the model uses.

### Changed

- Apply sets all changed parameters in one rebuild instead of one rebuild each.
  In a test with three changes, that took 5 to 7 seconds instead of 18. If
  Fusion refuses the set, they are applied one at a time, so one bad value does
  not stop the others.
- Switching the radius to or from Flat, or importing with Flat selected, is
  much faster: 3 to 5 seconds for a switch that used to take 20 to 50. Both
  radii are now set in one step, so Fusion no longer rebuilds the model with
  one flat end and one curved end along the way.
- The palette remembers which sections of the Parameters page are collapsed.
  Searching opens them all, so a match is never hidden.
- Clicking a setting's name puts the cursor in its value. It used to open a
  details box, which before an import said "Design Not Loaded" even though the
  value could be changed
  ([#1](https://github.com/bradandersonjr/ParametricGuitarFretboardMaker/issues/1)).
  The pencil still opens the details.
- Saved templates and preferences are kept in the user's profile instead of the
  add-in's folder: `%APPDATA%\bradandersonjr\ParametricGuitarFretboardMaker` on
  Windows, `~/Library/Application Support/bradandersonjr/ParametricGuitarFretboardMaker`
  on a Mac. Any found in the old place are moved there when the add-in starts.
- Neutral Fret and Fall-away Fret go up to 24, like Fret Count. They allowed 36.
- Fret Markers and Fall-away are next to the other fret sections on the
  Parameters page. They were at the bottom, because the default order had their
  names wrong.

### Fixed

- **Updating the add-in deleted saved templates.** They were inside the folder
  that an update replaces. This protects updates from 0.3.3 on. When updating
  from an older version, copy the files in its `templates/user` folder into the
  new version's `templates/user` folder before starting it.
- **Saving a template could replace another one without asking.** Using a name
  that is already taken now asks first.
- **A template loaded after changing the document's units was ignored.** If the
  palette was open during the change, the template looked already applied, and
  importing used the default values instead.
- **The built-in presets made the nut too narrow.** The margin outside the outer
  strings was too small. The 6-string is now 1.688 in (42.9 mm) wide instead of
  1.576 in (40.0 mm), the 7-string 1.875 in (47.6 mm) instead of 1.688 in
  (42.9 mm), and the bass 1.5 in (38.1 mm) instead of 1.313 in (33.3 mm). The
  7-string's strings are also slightly further apart: 40 mm in total, not 38.1.
- **Reports left out changes that were not applied yet.** It now shows the same
  values as the Parameters page.
- **Fretboard length in Reports was the distance to the last fret.** It is now
  called Nut to last fret.
- **The palette did not come back.** It hides when you switch to another
  document, and now shows again when you return, with anything you typed.
- **"Update available" could appear with nothing to download.** It compared with
  the version being worked on instead of the latest release.
- **Nut Length did nothing**
  ([#4](https://github.com/bradandersonjr/ParametricGuitarFretboardMaker/issues/4)).
  The template never used it: the width at the nut comes from Nut Slot Spacing,
  String Count and Margin Nut. Typing a Nut Length now sets the Nut Slot Spacing
  that gives it, and changing any of those three updates Nut Length. It used to
  start at 1.652 in (41.96 mm), which did not match the model, and now shows the
  real 1.5755 in (40.02 mm). The model itself has not changed.
- **Templates and share strings left out changes that were not applied yet.**
  They saved what the design held, without saying so. They now save the values
  on the Parameters page.
- **Templates and share strings were not converted between millimeters and
  inches.** A 3.2 mm nut width opened in an inch design as 3.2 in. Values are now
  converted to the design's units, and always saved with their unit. Those saved
  before without a unit are still read in the design's units.
- Changing one preference could undo another, such as the Reports precision,
  because each page kept its own copy of them.
- The banner announced v0.3.0, and Help gave a maximum of 36 frets instead of 24.
- A setting given a formula in Fusion showed the template's default value in the
  palette. It now shows what the formula works out to.
- **A newly opened palette showed default values instead of the design's.** The
  page checked for Fusion once, as it loaded, but Fusion connects slightly
  later. The page took itself to be in a browser and used placeholder values,
  always in inches. In a metric document, a changed length was then sent as
  millimeters and refused with "value 26.0 is below minimum 254 mm". The page
  now waits for Fusion.
- **Reports listed the wrong treble-side fret positions in Single Scale.**
  Single Scale sets `ScaleLengthTreb` to the expression `ScaleLengthBass`,
  which Reports could not read as a number, so it used the raw value instead.
  Fusion always gives that in centimeters: a 25.5 in scale was reported as
  64.77 and treated as multi-scale. Expressions that name another parameter
  are now followed, and raw values are converted to the document's units.
- **Blank rows in Reports.** Overall, body, headstock and neck thickness looked
  for parameters that do not exist, and nut spacing for one the palette is
  never sent. They now show real values. Neck width at the 1st and 12th fret
  is removed, because the design has no parameter for either.
- **Option buttons could show the wrong state.** Markers, Zero Fret, Blind
  Frets and Heel Curve started from fixed defaults and flipped before Fusion
  had made the change. They now show what the design contains, so a change that
  fails leaves the button as it was.
- **Import did nothing in a design that already had user parameters.** The
  template was only imported when there were none at all. It is now imported
  whenever the design has no fretboard, into a new document as before. Older
  fretboards without a fingerprint are still edited in place, and gain one.
- **The palette closed itself during an import.** It hides when you switch to
  another document, and treated the new fretboard's document as a switch.
- **Apply errors were only written to the log.** They are now listed at the top
  of the Parameters page.
- **Unsaved designs shared remembered radius and heel curve values.** They were
  stored by document name, so every "Untitled" design used the same ones, and
  saving a design lost them. They are now stored in the design itself.
- **A design opened in Flat could not be switched back.** Choosing Compound or
  Straight left 10000 in both radius boxes, which is out of range, so Apply was
  blocked. The palette now fills in the radii saved in the design, or the
  defaults if it has none.
- The palette kept showing the old radii after a mode change that sent no other
  values, and could carry radii over from one design to the next.
- Turning Heel Curve back on with nothing remembered set 4 in (102 mm) instead
  of the default 8 in (203.2 mm).
- **Open Templates Folder did nothing on a Mac.** It used a call that only
  exists on Windows.
- **The palette rendered in Courier New with no network.** JetBrains Mono and
  Space Mono were linked from Google Fonts in `index.html`, and the stacks in
  `tailwind.config.js` ended at the generic `monospace`. Because `sans` is
  mapped to JetBrains Mono as well, an offline Fusion fell all the way through
  to Courier New for the entire UI, body text included -- not just headings.

  Both families are now bundled: `src/fonts.css` declares the faces from
  `@fontsource`, Vite fingerprints the `.woff2` files into `ui_dist/assets`,
  and the page loads them from disk. No CDN, no network. The fallbacks are
  also real faces now (Cascadia Mono, Consolas, SF Mono, Menlo) rather than
  the bare generic, so a missing family degrades to Consolas instead of
  Courier.

  Latin `.woff2` only -- six files, ~120KB. Importing `@fontsource`'s own CSS
  would have pulled the Cyrillic, Greek, Vietnamese and latin-ext subsets plus
  a legacy `.woff` beside every `.woff2`: 48 files and 616KB, all committed,
  for a Latin UI in a Chromium 122 webview. Both families are OFL-1.1, which
  permits redistributing them here.

  This is what `_templates/palette/README.md` means by banning CDNs and web
  fonts; the rule was right and this palette was the exception to it.

## [0.3.2] - 2026-08-23

### Added

- The palette now follows Fusion's UI theme. All three themes are supported --
  Light Gray, Dark Blue and the hidden Dark Gray -- with neutrals read from
  Fusion's own theme files, so a docked palette matches the panels beside it
  instead of rendering as a white card against dark chrome.
- `useFusionTheme` hook, and a `PUSH_THEME` message pushed by Python on palette
  ready and on every re-show. Fusion raises no theme-changed event, so
  reopening the palette is what picks up a change made while it was closed.

### Fixed

- **Dark Gray rendered as Dark Blue.** `UserInterfaceThemes` defines only
  `LightGray`, `DarkBlue` and `Device` -- there is no `DarkGray` member,
  because Dark Gray is the hidden `weave-dark-gray` theme. Reading
  `themes.DarkGrayUserInterfaceTheme` raised `AttributeError`, which was
  swallowed and returned Dark Blue. The theme is now read from
  `Options.Get WeaveTheme` first, with the supported enum as the fallback.
- The `Device` theme is now resolved through `activeUserInterfaceTheme`, which
  reports the theme actually in use rather than the preference literal.
- An opaque grey box below the scrollbar thumb in every theme:
  `::-webkit-scrollbar-corner` and `::-webkit-scrollbar-button` were unstyled
  and fell back to the engine's default paint, which ignores the token colors.

### Changed

- Entry file carries the standard module docstring and metadata dunders.
- The vendored `lib/fusionAddInUtils/` corrections made here (bare `except:` →
  `except Exception`, unused `import os` dropped, stray `print()` removed) were
  promoted to the canonical copy at `C:\dev\Design\fusion` and propagated to
  the other scaffold projects.

### Added

- `LICENSE` (MIT).

### Fixed

- Removed README references to `docs/FINGERPRINT_IMPLEMENTATION.md`, which does
  not exist.

## [0.3.1] - 2026-03-08

### Changed
- Expanded parameter limits to support bass guitars, ukuleles, and extended-range instruments
  - FretCount minimum: 12 → 4 (supports ukuleles, mandolins, travel guitars)
  - StringCount range: 4–12 → 1–18 (supports ukulele, bass, extended-range, harp guitars)
  - ScaleLength range: 20–36 in → 10–45 in (ukulele ~13 in through long-scale bass ~43 in)
  - String gauges maximum: 0.1 in → 0.2 in (accommodates heavy bass strings)
  - NutLength, NutSlotSpacing, SaddleSpacing expanded for wider/narrower instruments
  - NutRadius and HeelRadius minimums reduced to 3 in for smaller instruments
  - HeelCurveRadius range: 1–12 in → 0.5–20 in
  - Neck thickness (FretThickness1/12) expanded for deeper bass necks
  - Fretboard, headstock, body, and overall guitar dimensions expanded

## [0.3.0] - 2026-03-07

### Added
- Customization Options drawer with toggles for Fret Slot Cuts, Nut Slot, Fret Markers, and Heel Curve Fillet
- Zero Fret action button: toggle Zero Fret Slot Cut suppression and ZeroFretAdjust parameter
- Blind Frets action button: toggle BlindFret parameter between enabled/disabled
- Heel Curve action button: toggle HeelCurveRadius between user value and flat (10000 in)
- Fret Markers style button: switch marker hole positions between Circles and Offset selection sets
- Fretboard radius mode buttons: Compound, Straight, and Flat — independent buttons replacing a single cycling control
- Draggable group reordering in the Parameters page, persisted via user preferences
- Persistent user preferences system synced between Python backend (filesystem) and React (localStorage)
- Beta disclaimer "Don't show again" checkbox, version-aware with per-release dismissal
- CSV template import infrastructure: backend parser, handler, guide, and sample file (UI marked Coming Soon)

### Changed
- Fret Slot Cuts toggle now automatically synchronizes Zero Fret Slot Cut suppression when Zero Fret is enabled
- Radius mode redesigned from single cycling button to three independent action buttons for clarity
- Options drawer renamed from TimelinePanel to OptionsPanel to better reflect its purpose
- "Quick Load Default" label shown on the initial-mode import button when no changes have been made

### Fixed
- Flat radius mode not applying correctly in Initial Mode before fretboard creation
- Radius mode button cycling past the last state sending an undefined selection set name to the backend
- initialChangeCount calculation using `||` (OR) instead of `+` (addition), masking zero-change state

## [0.2.0] - 2026-02-17

### Added
- Unified imperial/metric unit system with dual values stored in schema (no runtime conversion)
- Metric-specific schema fields: `defaultMetric`, `stepMetric`, `minMetric`, `maxMetric` for all length parameters
- Input validation system with min/max limits enforced in both UI and backend
- Custom parameter categories: create, delete, and assign user-defined groups persisted via Fusion comment tags
- Auto-apply new parameters immediately on creation (no staging step required)
- Unit indicator badge in header showing "Metric" or "Imperial" for current document
- Fretboard detection indicator in sidebar footer (green "Fretboard Loaded" / muted "No Fretboard")
- Batched undo/redo: entire parameter edits treated as single actions instead of per-keystroke
- History popover on undo/redo buttons showing past/future changes on hover
- Unified preset files with dual imperial/metric values (3 files instead of 6)
- Refresh button resets to schema defaults when in initial mode (before template load)
- Share page placeholder for future sharing functionality
- Dialog component (Radix UI)

### Changed
- Schema is now the single source of truth for both unit systems (76 parameters matching design + AppFingerprint)
- Schema reorganized into 13 groups (added Metadata group for AppFingerprint)
- Template loading uses smart value selection based on document unit (`_metric` key preference)
- Stepper +/- buttons auto-clamp to valid range (no error shown, always valid)
- Templates display only unit-appropriate values (metric mode shows 100% metric, no inches)
- Validation errors display unit-correct messages (e.g., "Max: 610.0 mm" in metric mode)
- Undo/redo history preserved across payload refreshes (only cleared on actual mode changes)
- Disabled ghost buttons now allow hover/tooltip display for better UX
- Backend metric conversion for live design parameters (inches → mm for metric documents)

### Fixed
- Template loading blank screen when `hasFingerprint`, `fingerprint`, and `extraParams` missing from payload
- Category combobox dropdown z-index layering behind modal dialogs (switched to fixed positioning)
- Template loading showing "Import & Apply" instead of "Apply N changes" in live mode
- Palette URL encoding to handle spaces in directory paths
- Context error handling in command execution
- Toolbar button duplicate in ADD-INS menu (cleaned up panel IDs)
- Schema parameters showing as changed (amber) in initial/metric mode when values match Fusion design
- Schema alignment with Fusion design: removed 25 parameters not present in design, renamed 5 to match actual parameter names
- Edited schema parameter descriptions now persist and display correctly after refresh in live mode

### Removed
- Unit switcher button (replaced by unit indicator badge)
- Redundant metric template files (consolidated into unified presets)
- Runtime `× 25.4` conversion for metric values (replaced by schema-stored metric defaults)

## [0.1.0] - 2026-02-13

### Added
- Initial release: Parametric Guitar Fretboard Maker add-in for Autodesk Fusion
- Parametric fretboard design with 96 customizable parameters across 12 groups
- Fingerprint system to track fretboards created with the app (pgfm format)
- Timeline panel UI for suppressing/unsuppressing features and groups
- Batch submission model for timeline changes via UI with server-side apply
- Full timeline management system with group traversal and suppression/unsuppression
- Environment variable-based debug mode configuration (DEBUG_MODE env var)
- React-based UI with Tailwind styling and Radix UI components
- HTTP bridge for bidirectional communication between AutodeskFusion and web UI
- TypeScript type definitions for all API interactions
- Comprehensive documentation: timeline management, parameter extraction, implementation guides

### Changed
- Schema version updated to 0.1.0 (was 0.3.0 from previous development)
- Improved TypeScript compilation with stricter error checking

### Fixed
- Removed unused Sheet component imports from OptionsPanel (SheetDescription, SheetHeader, SheetTitle)
- Removed unused `idx` variable in timeline items mapping
- Cleanup of build system to ensure proper TypeScript compilation

### Removed
-
