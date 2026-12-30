"""
Remembered values — radius and heel curve expressions to restore when a mode
is switched back on.

Stored as an attribute on the design itself. They used to live in
radius_cache.json keyed by document, but an unsaved document only has a name to
key on, so every "Untitled" design shared one entry and restored another
fretboard's values, and saving a design lost its entry. An attribute belongs to
one design and is saved with it.

radius_cache.json is still read, never written, for designs saved before this.
"""

import json
import os
import traceback
from typing import Dict, Optional
from .. import config
from . import fusionAddInUtils as futil

ATTRIBUTE_GROUP = 'ParametricGuitarFretboardMaker'
ATTRIBUTE_NAME = 'rememberedValues'

LEGACY_CACHE_FILE = os.path.join(config.ADDIN_ROOT, 'radius_cache.json')


def _load_legacy_entry(design) -> Dict[str, str]:
    """Read a saved design's entry from the old cache file."""
    # Only the cloud ID identifies a single design. The old "unsaved:<name>"
    # entries may belong to a different fretboard, so they are ignored.
    try:
        data_file = design.parentDocument.dataFile
        if not data_file or not os.path.exists(LEGACY_CACHE_FILE):
            return {}
        with open(LEGACY_CACHE_FILE, 'r', encoding='utf-8') as f:
            entry = json.load(f).get(f'datafile:{data_file.id}')
        return entry if isinstance(entry, dict) else {}
    except Exception:
        # Losing an old remembered value only means falling back to a default.
        return {}


def _load_entry(design) -> Dict[str, str]:
    """Return the values remembered for this design."""
    attribute = design.attributes.itemByName(ATTRIBUTE_GROUP, ATTRIBUTE_NAME)
    if not attribute:
        return _load_legacy_entry(design)
    try:
        entry = json.loads(attribute.value)
        return entry if isinstance(entry, dict) else {}
    except ValueError:
        futil.log('Remembered values are unreadable, ignoring them', force_console=True)
        return {}


def _remember(design, **values: str) -> None:
    """Add values to the ones remembered for this design."""
    try:
        entry = _load_entry(design)
        entry.update(values)
        design.attributes.add(ATTRIBUTE_GROUP, ATTRIBUTE_NAME, json.dumps(entry))
    except Exception:
        # Non-fatal: the mode still changes, it just cannot be restored later.
        futil.log(f'Could not remember {sorted(values)}:\n{traceback.format_exc()}',
                  force_console=True)


def _recall(design, key: str) -> Optional[str]:
    value = _load_entry(design).get(key)
    return value if isinstance(value, str) and value else None


def get_cached_radii(design) -> Optional[Dict[str, str]]:
    """Return the compound 'nutRadius' and 'heelRadius', or None if not remembered."""
    nut = _recall(design, 'nutRadius')
    heel = _recall(design, 'heelRadius')
    return {'nutRadius': nut, 'heelRadius': heel} if nut and heel else None


def set_cached_radii(design, nut_expr: str, heel_expr: str) -> None:
    """Remember the compound radius expressions."""
    _remember(design, nutRadius=nut_expr, heelRadius=heel_expr)


def get_cached_straight_nut(design) -> Optional[str]:
    """Return the NutRadius expression to restore in straight mode, or None."""
    return _recall(design, 'straightNutRadius')


def set_cached_straight_nut(design, nut_expr: str) -> None:
    """Remember the NutRadius expression used in straight mode."""
    _remember(design, straightNutRadius=nut_expr)


def get_cached_heel_curve(design) -> Optional[str]:
    """Return the HeelCurveRadius expression to restore, or None."""
    return _recall(design, 'heelCurve')


def set_cached_heel_curve(design, expression: str) -> None:
    """Remember the HeelCurveRadius expression."""
    _remember(design, heelCurve=expression)
