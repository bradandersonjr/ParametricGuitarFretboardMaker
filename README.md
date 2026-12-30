# Parametric Guitar Fretboard Maker

A specialized Autodesk Fusion add-in for designing custom guitar fretboards with precise parameter control. Create perfectly tailored fretboards based on your exact specifications—scale length, fret count, radius, and more.

## Features

- **Live preview**: A drawing of the fretboard follows the values as you type, before anything is applied to the model
- **Studio view**: Spread the palette across the Fusion window, with a large fretboard to click, an end view and a close-up of the slots
- **13 built-in presets**: Electric, baritone, acoustic and classical guitars, 7- and 8-string multi-scale, 4- and 5-string basses, and tenor ukulele
- **Full parameter control**:
  - Single or multi-scale, up to 24 frets
  - Compound, straight or flat radius
  - Width at the nut, string spacing and margins
  - Fret slots, nut slot, markers and heel
  - And more
- **Options**: Turn slots, markers, zero fret, blind frets and heel curve on or off, before or after importing
- **Reports**: Every fret, nut slot and marker position, plus widths, thickness, area and volume, ready to copy into a spreadsheet
- **Templates and sharing**: Save your own designs, or share one as a line of text
- **Inches or millimeters**: Follows the units of your Fusion document

## Installation

1. Download `ParametricGuitarFretboardMaker-vX.Y.Z.zip` from the [latest release](https://github.com/bradandersonjr/ParametricGuitarFretboardMaker/releases/latest), and extract it into your Fusion add-ins directory. The "Source code" zip there won't load in Fusion, because its folder has a different name.
   - **Windows:** `%APPDATA%\Autodesk\Autodesk Fusion 360\API\AddIns\`
   - **macOS:** `~/Library/Application Support/Autodesk/Autodesk Fusion 360/API/AddIns/`
2. In Fusion, open **Utilities → Add-Ins** (Shift+S).
3. Find **ParametricGuitarFretboardMaker** in the list and click **Run**. Turn on **Run on Startup** as well, or the button will be gone the next time you open Fusion.
4. A **Parametric Guitar: Fretboard Maker** button appears in the Solid toolbar under **Create**.
5. Click it to start designing custom fretboards.

## Updating

1. In Fusion, open **Utilities → Add-Ins** and click **Stop** on the add-in.
2. Replace the `ParametricGuitarFretboardMaker` folder with the new one, then click **Run**.

Saved templates and preferences are kept outside that folder, so replacing it does not affect them:

- **Windows:** `%APPDATA%\bradandersonjr\ParametricGuitarFretboardMaker\`
- **macOS:** `~/Library/Application Support/bradandersonjr/ParametricGuitarFretboardMaker/`

> [!WARNING]
> Versions before 0.3.3 kept them inside the add-in's folder. When updating from one of those, first copy the files in its `templates/user` folder into the new version's `templates/user` folder. The add-in moves them when it starts.

## Quick Start

1. Open or create a design, and click the **Parametric Guitar: Fretboard Maker** button in the toolbar. The palette opens on the left. The buttons at its top right change its size.
2. Load a preset from the **Templates** page, or start from the default values.
3. Adjust the values. The preview follows as you type. Click **Options** to choose slots, markers, zero fret, blind frets and heel curve.
4. Click **Import & Apply**. The fretboard opens in a new document, in the units of the design you had open.
5. Keep adjusting, and click **Apply** to update the model.
6. Copy the measurements you need from the **Reports** page, or export the model from Fusion.

## Project Structure

```
ParametricGuitarFretboardMaker/
├── ParametricGuitarFretboardMaker.py    # Add-in entry point
├── ParametricGuitarFretboardMaker.manifest
├── config.py                            # Global configuration
├── commands/
│   └── fretboardMaker/
│       ├── entry.py                     # Main command logic & event handlers
│       └── resources/                   # Toolbar button icons
├── lib/
│   ├── fusionAddInUtils/                # Logging, event handlers, error handling
│   ├── parameter_bridge.py              # HTML ↔ Python parameter sync
│   ├── feature_toggles.py               # Zero fret, blind frets, heel curve, radius
│   ├── timeline_manager.py              # Turns features on and off in the timeline
│   ├── palette_window.py                # Palette sizes and docking
│   ├── studio_layout.py                 # Hides and restores Fusion's panels for Studio
│   └── user_data.py                     # Where templates and preferences are kept
├── templates/                           # .f3d fretboard templates (inch & mm)
│   └── presets/                         # Built-in presets
├── schema/
│   └── parameters.schema.json           # Parameter contract (drives UI)
├── ui/                                  # React app source
│   ├── src/
│   │   ├── pages/                       # Page components
│   │   ├── components/                  # Reusable UI components
│   │   ├── lib/                         # Fretboard geometry, reports, units
│   │   └── App.tsx                      # Main React app
│   └── package.json
├── ui_dist/                             # Bundled offline UI build
├── CHANGELOG.md
├── LICENSE
└── README.md
```

## Architecture

### Core Systems

**Parameter System**: All fretboard parameters are defined in `schema/parameters.schema.json`. This drives both the UI form and the Python parameter bridge.

**Fretboard Templates**: The geometry lives in the two `.f3d` files. The add-in imports the one that matches the document's units and sets its user parameters. The options turn features on and off in the timeline.

**Drawings and Reports**: The palette works out the fretboard's shape from the same parameters, in `ui/src/lib`. That is how it can draw and measure a fretboard before there is a model.

**UI Bridge**: A bidirectional sync system keeps the React palette and Fusion design in lockstep:
- User changes in UI → Python applies to design
- Design changes → Payload sent back to UI for confirmation
- All changes are applied in one rebuild

**Fingerprint System**: A parameter in the design marks it as a fretboard made with this add-in. The palette then loads the design's own values, and Apply updates it instead of importing a new one.

### Key Technologies

- **Python 3**: Fusion add-in scripting
- **React + TypeScript**: Palette UI
- **Vite**: UI build tooling
- **Autodesk Fusion API**: Design automation and parameter management

## Development

### Setup

1. Clone the repository
2. Install Node dependencies: `cd ui && npm install`
3. Build the UI: `npm run build`
4. Copy or symlink the folder into your Fusion add-ins directory, under the name `ParametricGuitarFretboardMaker`

### Building the UI

```bash
cd ui
npm run dev      # Development server
npm run build    # Production build
npm run preview  # Preview production build
```

The production build is bundled into `ui_dist/` for offline use in Fusion.

## License

[MIT](LICENSE)

## Author

Built by [brad anderson jr.](https://bradandersonjr.com)

Maker, builder, and open-source enthusiast.
