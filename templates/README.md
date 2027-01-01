# Templates Directory

This folder contains parameter templates and reference files for the Parametric Guitar Fretboard Maker.

## Quick Start

### defaults.json - Parameter Reference File
List of the editable parameters with their default values (imperial and metric).

Use this to:
- Edit parameters directly in a text editor without opening the add-in
- Create new templates by copying and modifying this file
- Reference the available parameters

How to use:
1. Click "Open Templates Folder" on the add-in's Templates page, and open defaults.json in any text editor
2. Edit the parameters you want to customize
3. Save with a new name (e.g., my_bass.json) in the same folder
4. Load it from the add-in's Templates page

Example:
```json
{
  "name": "My Custom Guitar",
  "description": "7-string multiscale",
  "parameters": {
    "StringCount": "7",
    "ScaleLengthBass": "27.00",
    "ScaleLengthBass_metric": "686",
    "ScaleLengthTreb": "25.50",
    "ScaleLengthTreb_metric": "648"
  }
}
```

---

## Files & Folders

### defaults.json (in user/ subfolder)
Parameter reference file with 54 of the 55 editable parameters at their schema defaults. NutLength is left out; see Parameter Format below. The add-in puts a read-only copy of it in your templates folder.

### Preset Templates (presets/)
Built-in templates you can load directly in the add-in:
- standard_guitar.json - 25.5" 22-fret 6-string
- single_cut_guitar.json - 24.75" 22-fret 6-string
- double_cut_guitar.json - 25" 24-fret 6-string
- baritone_guitar.json - 27" 22-fret 6-string baritone
- multiscale_7string.json - 27"-25.5" 24-fret fan-fret 7-string
- multiscale_8string.json - 28"-26.5" 24-fret fan-fret 8-string
- acoustic_guitar.json - 25.4" 20-fret steel-string acoustic
- classical_guitar.json - 650 mm 19-fret classical, flat fretboard
- bass_guitar.json - 34" 21-fret 4-string bass
- bass_guitar_5string.json - 34" 21-fret 5-string bass
- bass_guitar_multiscale_5string.json - 37"-34" 24-fret fan-fret 5-string bass
- bass_guitar_short_scale.json - 30" 19-fret 4-string bass
- tenor_ukulele.json - 17" 19-fret tenor ukulele, flat fretboard

They are starting points based on typical published dimensions, not copies of a particular instrument. Check the widths and string spacing against your own nut and bridge before cutting.

### User Templates
Templates you save in the add-in are not kept here, because updating the add-in replaces this folder. They are in your user profile:
- Windows: %APPDATA%\bradandersonjr\ParametricGuitarFretboardMaker\templates
- macOS: ~/Library/Application Support/bradandersonjr/ParametricGuitarFretboardMaker/templates

Templates found in the user/ subfolder, where versions before 0.3.3 saved them, are moved there when the add-in starts.

### Fusion Template Files
Design templates used internally:
- fretboard_imperial.f3d - Template for imperial (inch) documents
- fretboard_metric.f3d - Template for metric (mm) documents

### Parameter Reference
- ExportedParametersImperial.csv - User parameters of the imperial template, exported from Fusion
- ExportedParametersMetric.csv - User parameters of the metric template, exported from Fusion

---

## Creating Custom Templates

### Step 1: Edit defaults.json
Open the file and modify only the parameters you want to customize:

```json
{
  "name": "Custom Guitar Name",
  "description": "Custom guitar description",
  "name_metric": "Custom Guitar Name",
  "description_metric": "Custom guitar description (metric)",
  "parameters": {
    "FretCount": "24",
    "StringCount": "6",
    "ScaleLengthBass": "25.50",
    "ScaleLengthBass_metric": "648"
  }
}
```

### Step 2: Save with a New Name
Save your file as my_template.json in your templates folder

### Step 3: Load in the Add-in
1. Open Parametric Guitar: Fretboard Maker
2. Go to the Templates page
3. Click "Load" on your template, under My templates
4. Click "Import & Apply" on the Parameters page, or "Apply" if the design already has a fretboard

---

## Parameter Format

- Unitless parameters (counts, fractions): "FretCount": "24"
- Imperial lengths (inches): "ScaleLengthBass": "25.50"
- Metric lengths (millimeters): "ScaleLengthBass_metric": "648"

The strings in the drawings are set beside "parameters", not in it: "stringType" can be "nickel", "bronze", "nylon" or "auto". Without it, the add-in uses "auto". It does not change the model.

All length parameters should include both imperial and metric variants for full compatibility.

NutLength is not in defaults.json because it is worked out from NutSlotSpacing, StringCount and MarginNut. To change the width at the nut in a template, change NutSlotSpacing.

---

## Fusion Template Files (Advanced)

If you need to modify the base Fusion templates (fretboard_imperial.f3d or fretboard_metric.f3d):

Requirements:
- Both files must use the same user parameter names
- Include a TEMPLATE_VERSION user parameter (e.g., "1.0.0")
- Save with timeline marker at start (no geometry visible on initial import)
- Fretboard should be its own component (not loose geometry in the root)
