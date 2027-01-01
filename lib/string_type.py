"""
String type — which strings the palette's drawings show on a design.

The model has no strings, so there is no parameter to keep this in. It is an
attribute on the design, like the values in radius_cache.py, and is saved with
it. The palette decides what each type means, see ui/src/lib/string-type.ts.
"""

from .radius_cache import ATTRIBUTE_GROUP

ATTRIBUTE_NAME = 'stringType'


def load(design):
    """Return the design's string type, or None if none was ever saved."""
    attribute = design.attributes.itemByName(ATTRIBUTE_GROUP, ATTRIBUTE_NAME)
    return attribute.value if attribute else None


def save(design, string_type: str) -> None:
    """Save the string type in the design, unless it is there already."""
    # Setting an attribute marks the document as changed.
    if load(design) != string_type:
        design.attributes.add(ATTRIBUTE_GROUP, ATTRIBUTE_NAME, string_type)
