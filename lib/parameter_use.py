"""
Parameter use — which settings change the model, and how Nut Length is worked out.

The fretboard template carries settings that none of its dimensions use. The
palette marks those, so a change that does nothing is not a surprise.
"""

import adsk.core
import adsk.fusion

from .fingerprint import is_fretboard
from .schema import load_schema

# The template never uses Nut Length. The width at the nut comes from these.
_NUT_WIDTH_INPUTS = ('NutSlotSpacing', 'StringCount', 'MarginNut')
_NUT_WIDTH_EXPRESSION = 'NutSlotSpacing * ( StringCount - 1 ) + 2 * MarginNut'


def _find_uses(param, names: set = None) -> tuple:
    """Return the user parameters that depend on this one, and whether the model does."""
    names = set() if names is None else names
    changes_model = False
    dependents = param.dependentParameters
    for i in range(dependents.count):
        dependent = dependents.item(i)
        if adsk.fusion.ModelParameter.cast(dependent):
            changes_model = True
        elif dependent.name not in names:
            names.add(dependent.name)
            changes_model = _find_uses(dependent, names)[1] or changes_model
    return names, changes_model


def _can_link_nut_length(design: adsk.fusion.Design) -> bool:
    params = design.userParameters
    nut_length = params.itemByName('NutLength')
    if nut_length is None or any(params.itemByName(name) is None for name in _NUT_WIDTH_INPUTS):
        return False
    # Someone may have made the slot spacing follow Nut Length themselves.
    # Fusion refuses a circular reference, and theirs already works.
    return not _find_uses(nut_length)[0].intersection(_NUT_WIDTH_INPUTS)


def link_nut_length(design: adsk.fusion.Design) -> None:
    """Make Nut Length the real width at the nut in a newly opened template."""
    if _can_link_nut_length(design):
        design.userParameters.itemByName('NutLength').expression = _NUT_WIDTH_EXPRESSION


def describe_use(groups: list, design: adsk.fusion.Design = None) -> None:
    """Add 'changesModel' to each setting in a payload, and Nut Length's formula."""
    schema = load_schema() or {}
    unused = {
        param['name']
        for group in schema.get('groups', [])
        for param in group.get('parameters', [])
        if not param.get('changesModel', True)
    }
    # Without a fretboard, the template is what these settings will go into.
    fretboard = design if design and is_fretboard(design) else None

    for group in groups:
        for param in group['parameters']:
            name = param['name']
            # The design can use a setting that the template does not.
            live = fretboard.userParameters.itemByName(name) if fretboard and name in unused else None
            param['changesModel'] = name not in unused or bool(live and _find_uses(live)[1])
            if name == 'NutLength' and (fretboard is None or _can_link_nut_length(fretboard)):
                param['derivedExpression'] = _NUT_WIDTH_EXPRESSION
