"""
Feature toggles — zero fret, blind frets, heel curve, radius mode, and hole remapping.

Each function manipulates Fusion design parameters or timeline items directly.
Extracted from parameter_bridge.py for cleaner separation of concerns.
"""

import adsk.core
import adsk.fusion

from . import fusionAddInUtils as futil
from . import timeline_manager
from . import radius_cache
from .schema import load_schema
from .units import get_document_unit, is_metric_length_unit

# "Flat" is a radius too large to see: 10000 in, or 254000 mm. In centimeters.
FLAT_RADIUS_CM = 25400

MARKER_HOLE_NAME = 'Markers Top - Circles'

# The sketch the top marker holes sit on shows which style is in use. Order
# matches the button's states in OptionsPanel.tsx.
MARKER_SKETCHES = ('Markers Top - Circle', 'Markers Top - Offset')


# ═══════════════════════════════════════════════════════════════════
# Option states
# ═══════════════════════════════════════════════════════════════════

def _find_marker_style(design):
    """Return the index of the marker style in use, or None if it cannot be read."""
    for component in design.allComponents:
        hole = component.features.holeFeatures.itemByName(MARKER_HOLE_NAME)
        if not hole:
            continue
        position = adsk.fusion.SketchPointsHolePositionDefinition.cast(
            hole.holePositionDefinition)
        if position and position.sketchPoints.count:
            sketch_name = position.sketchPoints.item(0).parentSketch.name
            if sketch_name in MARKER_SKETCHES:
                return MARKER_SKETCHES.index(sketch_name)
    return None


def get_option_states(design: adsk.fusion.Design) -> dict:
    """Return the state index of each Options-panel button, keyed by button id."""
    # Read from the parameters each toggle writes. Zero Fret does not use the
    # slot cut's suppression because the Fret Slot Cuts toggle suppresses it too.
    params = design.userParameters
    states = {}
    for button_id, param_name, is_on in (
        ('zeroFret', 'ZeroFretAdjust', lambda value: value > 0),
        ('blindFrets', 'BlindFret', lambda value: value > 0),
        ('heelCurve', 'HeelCurveRadius', lambda value: value < FLAT_RADIUS_CM - 1),
    ):
        param = params.itemByName(param_name)
        if param:
            states[button_id] = int(is_on(param.value))

    # A state that cannot be read is left out, and the button keeps its default.
    try:
        marker_style = _find_marker_style(design)
        if marker_style is not None:
            states['markerStyle'] = marker_style
    except Exception:
        futil.log('get_option_states: could not read the marker style', force_console=True)
    return states


# ═══════════════════════════════════════════════════════════════════
# Hole remap helpers
# ═══════════════════════════════════════════════════════════════════

def _remap_fail(message: str) -> dict:
    """Return a standardized remap failure result."""
    futil.log(f'remap_hole: FAIL — {message}', force_console=True)
    return {'success': False, 'message': message}


def _collect_unique_tokens(sel_set) -> list:
    """Collect de-duplicated entity tokens from a selection set.

    Tokens survive timeline rolls; object references do not.
    """
    entities = sel_set.entities
    try:
        count = entities.count
    except AttributeError:
        count = len(entities)

    raw = []
    try:
        for i in range(count):
            raw.append(entities.item(i).entityToken)
    except AttributeError:
        for ent in entities:
            raw.append(ent.entityToken)

    seen = set()
    unique = []
    for t in raw:
        if t not in seen:
            seen.add(t)
            unique.append(t)
    if len(unique) != len(raw):
        futil.log(f'remap_hole: de-duplicated tokens {len(raw)} -> {len(unique)}', force_console=True)
    return unique


def _resolve_sketch_points(design, selection_set_name: str, tokens: list):
    """Resolve sketch points after a timeline roll.

    Primary: re-fetch the live selection set (entities may still be valid).
    Fallback: resolve each pre-collected token via design.findEntityByToken().

    Returns (ObjectCollection of SketchPoints, list of skipped objectType strings).
    """
    pts = adsk.core.ObjectCollection.create()
    skipped = []
    seen_tokens = set()

    # Primary: live re-fetch from the selection set
    try:
        live_set = design.selectionSets.itemByName(selection_set_name)
        if live_set:
            live_entities = live_set.entities
            try:
                live_iter = [live_entities.item(i) for i in range(live_entities.count)]
            except AttributeError:
                live_iter = list(live_entities)
            for ent in live_iter:
                point = adsk.fusion.SketchPoint.cast(ent)
                if point and point.isValid:
                    tok = getattr(point, 'entityToken', '')
                    if tok and tok in seen_tokens:
                        continue
                    if tok:
                        seen_tokens.add(tok)
                    pts.add(point)
    except Exception as e:
        futil.log(f'remap_hole: live re-fetch failed: {e}', force_console=True)

    # Fallback: token-based resolution (only if live path yielded nothing)
    if pts.count == 0:
        for token in tokens:
            resolved = design.findEntityByToken(token)
            if resolved and len(resolved) > 0:
                point = adsk.fusion.SketchPoint.cast(resolved[0])
                if point and point.isValid:
                    pts.add(point)
                else:
                    try:
                        skipped.append(resolved[0].objectType)
                    except Exception:
                        skipped.append('Unknown')

    return pts, skipped


# ═══════════════════════════════════════════════════════════════════
# Hole remap
# ═══════════════════════════════════════════════════════════════════

def remap_hole_to_selection_set(
    design: adsk.fusion.Design,
    hole_name: str,
    selection_set_name: str,
) -> dict:
    """Remap a HoleFeature to use sketch points from a different Selection Set.

    Rolls the timeline before the hole, calls setPositionBySketchPoints()
    with the resolved points, then restores the timeline to the end.

    Returns:
        dict: { 'success': bool, 'message': str }
    """
    timeline = design.timeline
    timeline_rolled = False

    try:
        # ── 1. Find the hole feature ─────────────────────────────
        item = timeline_manager.find_item_by_name(design, hole_name, exact=True)
        if not item:
            return _remap_fail(f'Hole feature "{hole_name}" not found in timeline')

        timeline_obj = item.get('object')
        if not timeline_obj:
            return _remap_fail(f'Hole feature "{hole_name}" has no timeline object')

        entity = timeline_obj.entity
        hole_feature = adsk.fusion.HoleFeature.cast(entity) if entity else None
        if not hole_feature or not hole_feature.isValid:
            return _remap_fail(f'"{hole_name}" is not a valid HoleFeature')

        futil.log(f'remap_hole: found "{hole_name}"', force_console=True)

        # ── 2. Collect entity tokens from selection set ──────────
        sel_set = design.selectionSets.itemByName(selection_set_name)
        if not sel_set:
            return _remap_fail(f'Selection set "{selection_set_name}" not found')

        tokens = _collect_unique_tokens(sel_set)
        if not tokens:
            return _remap_fail(f'Selection set "{selection_set_name}" is empty')

        futil.log(f'remap_hole: {len(tokens)} tokens from "{selection_set_name}"', force_console=True)

        # ── 3. Expand parent group if collapsed ─────────────────
        parent_group = None
        was_collapsed = False
        try:
            pg = timeline_obj.parentGroup
            if pg:
                parent_group = adsk.fusion.TimelineGroup.cast(pg)
                if parent_group and parent_group.isCollapsed:
                    was_collapsed = True
                    parent_group.isCollapsed = False
                    futil.log('remap_hole: expanded parent group', force_console=True)
        except Exception:
            pass

        # ── 4. Roll timeline before the hole (exclusive) ─────────
        timeline_obj.rollTo(True)
        timeline_rolled = True

        # ── 5. Resolve tokens to SketchPoints after roll ─────────
        pts, skipped = _resolve_sketch_points(design, selection_set_name, tokens)

        if pts.count == 0:
            return _remap_fail('No sketch points could be resolved after timeline roll')
        if skipped:
            return _remap_fail(
                'Selection set contains non-SketchPoint entities: '
                + ', '.join(sorted(set(skipped)))
            )

        futil.log(f'remap_hole: resolved {pts.count} sketch points', force_console=True)

        # ── 6. Surgical remap ────────────────────────────────────
        hole_feature.setPositionBySketchPoints(pts)

        futil.log(
            f'remap_hole: remapped to {pts.count} point(s) from "{selection_set_name}"',
            force_console=True,
        )
        return {
            'success': True,
            'message': f'Remapped "{hole_name}" to {pts.count} point(s) from "{selection_set_name}"',
        }

    except Exception as e:
        futil.log(f'remap_hole: error: {e}', force_console=True)
        return _remap_fail(str(e))

    finally:
        if timeline_rolled:
            try:
                timeline.moveToEnd()
                futil.log('remap_hole: timeline restored', force_console=True)
            except Exception as restore_err:
                futil.log(f'remap_hole: failed to restore timeline: {restore_err}',
                          force_console=True)
        if was_collapsed and parent_group:
            try:
                parent_group.isCollapsed = True
            except Exception:
                pass


# ═══════════════════════════════════════════════════════════════════
# Zero Fret toggle
# ═══════════════════════════════════════════════════════════════════

def toggle_zero_fret(design: adsk.fusion.Design, enabled: bool) -> dict:
    """Toggle the Zero Fret feature on/off.

    When enabled: unsuppress 'Zero Fret Slot Cut' group, set ZeroFretAdjust to FretCrownWidth * 1
    When disabled: suppress 'Zero Fret Slot Cut' group, set ZeroFretAdjust to FretCrownWidth * 0
    """
    try:
        item = timeline_manager.find_item_by_name(design, 'Zero Fret Slot Cut', exact=True)
        if not item:
            return {'success': False, 'message': 'Zero Fret Slot Cut group not found in timeline'}

        timeline_obj = item.get('object')
        if not timeline_obj:
            return {'success': False, 'message': 'Zero Fret Slot Cut has no timeline object'}

        try:
            timeline_obj.isSuppressed = not enabled
            futil.log(f'toggle_zero_fret: set suppressed={not enabled}', force_console=True)
        except Exception as e:
            futil.log(f'toggle_zero_fret: failed to set suppression: {e}', force_console=True)
            return {'success': False, 'message': f'Failed to set suppression state: {str(e)}'}

        # Update ZeroFretAdjust parameter (non-fatal)
        try:
            new_expr = 'FretCrownWidth * 1' if enabled else 'FretCrownWidth * 0'
            zero_fret_adjust = design.userParameters.itemByName('ZeroFretAdjust')
            if zero_fret_adjust:
                zero_fret_adjust.expression = new_expr
                futil.log(f'toggle_zero_fret: set ZeroFretAdjust = "{new_expr}"', force_console=True)
            else:
                futil.log('toggle_zero_fret: ZeroFretAdjust parameter not found', force_console=True)
        except Exception as e:
            futil.log(f'toggle_zero_fret: failed to update parameter: {e}', force_console=True)

        status = 'enabled' if enabled else 'disabled'
        return {'success': True, 'message': f'Zero Fret {status}'}

    except Exception as e:
        futil.log(f'toggle_zero_fret: error: {e}', force_console=True)
        return {'success': False, 'message': str(e)}


# ═══════════════════════════════════════════════════════════════════
# Blind Frets toggle
# ═══════════════════════════════════════════════════════════════════

def toggle_blind_frets(design: adsk.fusion.Design, enabled: bool) -> dict:
    """Toggle the Blind Frets feature on/off by updating the BlindFret parameter.

    When enabled: BlindFret = 0.0625 in * 1
    When disabled: BlindFret = 0.0625 in * -1
    """
    try:
        blind_fret = design.userParameters.itemByName('BlindFret')
        if not blind_fret:
            return {'success': False, 'message': 'BlindFret parameter not found'}

        new_expr = '0.0625 in * 1' if enabled else '0.0625 in * -1'
        blind_fret.expression = new_expr
        futil.log(f'toggle_blind_frets: set BlindFret = "{new_expr}"', force_console=True)

        status = 'enabled' if enabled else 'disabled'
        return {'success': True, 'message': f'Blind Frets {status}'}

    except Exception as e:
        futil.log(f'toggle_blind_frets: error: {e}', force_console=True)
        return {'success': False, 'message': str(e)}


# ═══════════════════════════════════════════════════════════════════
# Radius mode
# ═══════════════════════════════════════════════════════════════════

def set_together(design: adsk.fusion.Design, expressions: dict) -> None:
    """Set several user parameters in one step, so Fusion rebuilds the model once."""
    # Needed for the two radii. One at a time, Fusion first rebuilds with one
    # flat end and one curved end, which is so slow to compute that switching
    # to or from flat took 20 to 50 seconds instead of 3 to 5.
    params = [design.userParameters.itemByName(name) for name in expressions]
    values = [adsk.core.ValueInput.createByString(expr) for expr in expressions.values()]
    if not design.modifyParameters(params, values):
        raise RuntimeError('Fusion did not accept the values')


def get_remembered_radii(design: adsk.fusion.Design) -> dict:
    """Return the radii each mode would restore, as numbers in document units."""
    # The palette fills these in when a design that was saved flat is switched
    # back. It cannot do that from the design, which only holds the flat value.
    unit = get_document_unit(design)

    def to_number(expression):
        units = design.unitsManager
        return round(units.convert(units.evaluateExpression(expression, unit), 'cm', unit), 6)

    remembered = {}
    try:
        compound = radius_cache.get_cached_radii(design)
        if compound:
            remembered['compound'] = {
                'nut': to_number(compound['nutRadius']),
                'heel': to_number(compound['heelRadius']),
            }
        straight_nut = radius_cache.get_cached_straight_nut(design)
        if straight_nut:
            remembered['straightNut'] = to_number(straight_nut)
    except Exception:
        # An expression can name a parameter that has since been deleted. The
        # palette falls back to the default radii for anything left out.
        futil.log('get_remembered_radii: a remembered radius could not be read', force_console=True)
    return remembered


def radius_mode_expressions(design: adsk.fusion.Design, mode: str) -> dict:
    """Return the radius expressions for a mode, remembering the current ones.

    Modes:
    - 'straight': HeelRadius = NutRadius (parameter reference)
    - 'compound': HeelRadius has an independent value (default behavior)
    - 'flat': both radii are 10000 in / 254000 mm

    Only returned, not set, so they go into the same rebuild as other changes.
    """
    params = design.userParameters
    nut_expr = params.itemByName('NutRadius').expression.strip()
    heel_expr = params.itemByName('HeelRadius').expression.strip()

    if heel_expr.lower() == 'nutradius':
        current_mode = 'straight'
    elif nut_expr == heel_expr and nut_expr in ('10000 in', '254000 mm'):
        current_mode = 'flat'
    else:
        current_mode = 'compound'

    if mode != 'compound' and current_mode == 'compound':
        radius_cache.set_cached_radii(design, nut_expr, heel_expr)
    if mode == 'flat' and current_mode == 'straight':
        radius_cache.set_cached_straight_nut(design, nut_expr)
    futil.log(f'radius mode: {current_mode} to {mode}', force_console=True)

    if mode == 'flat':
        is_metric = is_metric_length_unit(get_document_unit(design))
        flat_expr = '254000 mm' if is_metric else '10000 in'
        return {'NutRadius': flat_expr, 'HeelRadius': flat_expr}

    if mode == 'straight':
        if current_mode == 'flat':
            nut_expr = radius_cache.get_cached_straight_nut(design) or nut_expr
        return {'NutRadius': nut_expr, 'HeelRadius': 'NutRadius'}

    if mode == 'compound':
        cached = radius_cache.get_cached_radii(design)
        if cached:
            return {'NutRadius': cached['nutRadius'], 'HeelRadius': cached['heelRadius']}
        # Nothing to restore: give the heel its own copy of the nut's value.
        return {'HeelRadius': nut_expr} if current_mode == 'straight' else {}

    raise ValueError(f'Unknown radius mode: {mode}')


# ═══════════════════════════════════════════════════════════════════
# Heel Curve toggle
# ═══════════════════════════════════════════════════════════════════

def _schema_default(name: str, is_metric: bool) -> str:
    """Return a length parameter's schema default as an expression with units."""
    for group in load_schema()['groups']:
        for param in group['parameters']:
            if param['name'] == name:
                return f"{param['defaultMetric']} mm" if is_metric else f"{param['default']} in"
    raise KeyError(name)


def toggle_heel_curve(design: adsk.fusion.Design, enabled: bool) -> dict:
    """Toggle the Heel Curve between user value and flat (10000 in / 254000 mm).

    When disabling (enabled=False): Cache current value, then set to flat
    When enabling (enabled=True): Restore cached value (or schema default)
    """
    try:
        heel_curve = design.userParameters.itemByName('HeelCurveRadius')
        if not heel_curve:
            return {'success': False, 'message': 'HeelCurveRadius parameter not found'}

        is_metric = is_metric_length_unit(get_document_unit(design))
        current_expr = heel_curve.expression
        flat_expr = '254000 mm' if is_metric else '10000 in'

        if enabled:
            cached_value = radius_cache.get_cached_heel_curve(design)
            if cached_value:
                heel_curve.expression = cached_value
                futil.log(f'toggle_heel_curve: restored "{cached_value}"', force_console=True)
            else:
                default_expr = _schema_default('HeelCurveRadius', is_metric)
                heel_curve.expression = default_expr
                futil.log(f'toggle_heel_curve: nothing remembered, using schema default "{default_expr}"', force_console=True)

            message = 'Heel Curve enabled'
        else:
            # Tested by size, not text, so turning it off twice cannot remember flat.
            if heel_curve.value < FLAT_RADIUS_CM - 1:
                radius_cache.set_cached_heel_curve(design, current_expr)
                futil.log(f'toggle_heel_curve: remembered "{current_expr}"', force_console=True)

            heel_curve.expression = flat_expr
            futil.log(f'toggle_heel_curve: set to flat "{flat_expr}"', force_console=True)
            message = 'Heel Curve disabled (flat)'

        return {'success': True, 'message': message}

    except Exception as e:
        futil.log(f'toggle_heel_curve: error: {e}', force_console=True)
        return {'success': False, 'message': str(e)}
