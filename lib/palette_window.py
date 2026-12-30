"""
Palette window — its size and docking, kept from one opening to the next.

The palette has a compact, a full and a wide studio size, switched by buttons on
the page. Dragging the edges changes whichever is in use, so each keeps its own.
Studio docks along the top, where Fusion stretches it to the full width, and
leaving it puts the palette back where it was.

Not part of preferences.json: the page saves that file whole, from a copy of its
own, which would put an old size back.
"""

import json
import time

import adsk.core

from . import fusionAddInUtils as futil
from . import user_data

WINDOW_FILE = user_data.DATA_DIR / 'palette.json'

DEFAULT_SIZES = {'compact': [420, 640], 'full': [680, 1000], 'studio': [1200, 800]}
_SANE_PIXELS = range(200, 10001)
# Height of the title bar Fusion puts on top of the page
_TITLE_BAR = 40

_STATES = adsk.core.PaletteDockingStates
_DOCKING = {
    'floating': _STATES.PaletteDockStateFloating,
    'top': _STATES.PaletteDockStateTop,
    'bottom': _STATES.PaletteDockStateBottom,
    'left': _STATES.PaletteDockStateLeft,
    'right': _STATES.PaletteDockStateRight,
}

# The palette's size when the mode was last switched. Until it changes, Fusion
# has not resized the palette, so it still shows the other mode's size.
_size_at_switch = None

# When Studio was last entered or left, until Fusion has finished resizing, and
# the size asked for on leaving
_switched_at = None
_size_after_studio = None
_SETTLE_SECONDS = 3

# Where a floating palette was before Studio. Not saved, as the screens may
# have changed by the next session.
_floating_position = None

# A strip of canvas lower than this below Studio is not worth leaving
_LEAST_CANVAS = 100


def _load() -> dict:
    """Return what was saved: the mode, the sizes seen so far, and the docking."""
    window = {'mode': 'full', 'sizes': {}, 'docking': None}
    try:
        stored = json.loads(WINDOW_FILE.read_text(encoding='utf-8'))
        if stored['mode'] in DEFAULT_SIZES:
            window['mode'] = stored['mode']
        if stored['docking'] in _DOCKING:
            window['docking'] = stored['docking']
        window['sizes'] = {
            mode: [width, height] for mode, (width, height) in stored['sizes'].items()
            if mode in DEFAULT_SIZES and width in _SANE_PIXELS and height in _SANE_PIXELS
        }
    except FileNotFoundError:
        pass
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as e:
        futil.log(f'Palette window: Ignoring {WINDOW_FILE}: {e}', force_console=True)
    return window


def _save(window: dict) -> None:
    try:
        WINDOW_FILE.parent.mkdir(parents=True, exist_ok=True)
        WINDOW_FILE.write_text(json.dumps(window, indent=2), encoding='utf-8')
    except OSError as e:
        futil.log(f'Palette window: Could not save {WINDOW_FILE}: {e}', force_console=True)


def _size(window: dict) -> list:
    return window['sizes'].get(window['mode'], DEFAULT_SIZES[window['mode']])


def _fit(size: list, screen) -> list:
    """Shrink a size to the screen, whose bottom would otherwise hide Apply."""
    try:
        width, height = (int(pixels) for pixels in screen)
    except (TypeError, ValueError):
        return size
    if width not in _SANE_PIXELS or height - _TITLE_BAR not in _SANE_PIXELS:
        return size
    return [min(size[0], width), min(size[1], height - _TITLE_BAR)]


def _is_docked_on_top(palette: adsk.core.Palette) -> bool:
    return palette.dockingState == _DOCKING['top']


def _studio_height(palette: adsk.core.Palette, window: dict) -> int:
    """Return the height for Studio, which is at most that of the canvas."""
    height = _size(window)[1]
    if palette.dockingState in (_DOCKING['left'], _DOCKING['right']):
        canvas = palette.height
    else:
        viewport = adsk.core.Application.get().activeViewport
        if not viewport:
            return height
        canvas = viewport.height
        # The two can differ in units on a scaled display
        if _is_docked_on_top(palette) and viewport.width:
            canvas = int(canvas * palette.width / viewport.width)
    if canvas not in _SANE_PIXELS:
        return height
    return canvas if height > canvas - _LEAST_CANVAS else height


def _dock_studio(palette: adsk.core.Palette, window: dict) -> bool:
    """Dock along the top. Returns whether that changes the palette."""
    height = _studio_height(palette, window)
    if _is_docked_on_top(palette) and palette.height == height:
        return False
    palette.dockingState = _DOCKING['top']
    palette.height = height
    return True


def _undock_studio(palette: adsk.core.Palette, window: dict) -> None:
    """Put the palette back where it was before Studio."""
    docking = window['docking'] or 'left'
    palette.dockingState = _DOCKING[docking]
    if docking == 'floating' and _floating_position:
        palette.setPosition(*_floating_position)


def mode() -> str:
    return _load()['mode']


def opening_size() -> list:
    """Return the width and height to create the palette with."""
    return _size(_load())


def restore(palette: adsk.core.Palette) -> None:
    """Dock a new palette where it last was, or on the left the first time."""
    global _switched_at

    window = _load()
    if window['mode'] == 'studio':
        _switched_at = time.monotonic()
        _dock_studio(palette, window)
        return

    docking = window['docking']
    if docking:
        palette.dockingState = _DOCKING[docking]
    elif palette.dockingState == _DOCKING['floating']:
        palette.dockingState = _DOCKING['left']

    # Docking can change the size
    if window['sizes']:
        palette.setSize(*_size(window))


def record(palette: adsk.core.Palette) -> None:
    """Remember the size and docking the palette has now."""
    global _size_at_switch

    if not palette.isVisible:
        return
    width, height = palette.width, palette.height
    if width not in _SANE_PIXELS or height not in _SANE_PIXELS:
        return
    if [width, height] == _size_at_switch:
        return
    _size_at_switch = None

    window = _load()
    before = json.dumps(window)
    docking = next((name for name, state in _DOCKING.items() if state == palette.dockingState), None)
    # Studio's own docking is not where the other sizes belong
    if window['mode'] != 'studio':
        window['docking'] = docking

    # A docked palette fills the window one way, which says nothing about the
    # size it should have when floating.
    kept_width, kept_height = _size(window)
    if docking in ('left', 'right'):
        height = kept_height
    elif docking in ('top', 'bottom'):
        width = kept_width
    window['sizes'][window['mode']] = [width, height]

    if json.dumps(window) != before:
        _save(window)


def settle(palette: adsk.core.Palette) -> None:
    """Remember a size the page reports, once Fusion is done switching modes.

    Docking can undo a size that was set along with it, so that is set again."""
    global _switched_at

    is_switching = _switched_at is not None and time.monotonic() - _switched_at < _SETTLE_SECONDS
    _switched_at = None
    if is_switching and palette.isVisible:
        window = _load()
        if window['mode'] == 'studio':
            if _dock_studio(palette, window):
                return
        else:
            width, height = _size_after_studio
            # Docked, a palette fills the canvas one way
            is_width_free = palette.dockingState not in (_DOCKING['top'], _DOCKING['bottom'])
            is_height_free = palette.dockingState not in (_DOCKING['left'], _DOCKING['right'])
            if (is_width_free and palette.width != width) or (is_height_free and palette.height != height):
                palette.setSize(width, height)
                return
    record(palette)


def switch_mode(palette: adsk.core.Palette, new_mode: str, screen=None) -> bool:
    """Resize the palette to a mode's size, no larger than the screen if given.

    Returns whether that is a new size."""
    global _size_at_switch, _switched_at, _size_after_studio, _floating_position

    if new_mode not in DEFAULT_SIZES:
        raise ValueError(f'Unknown palette size: {new_mode}')

    # Still changing size means there is nothing of the user's to remember
    if _switched_at is None or time.monotonic() - _switched_at >= _SETTLE_SECONDS:
        record(palette)
    window = _load()
    was_studio = window['mode'] == 'studio'
    window['mode'] = new_mode
    _save(window)

    _size_at_switch = [palette.width, palette.height]
    _switched_at = time.monotonic() if was_studio or new_mode == 'studio' else None

    if new_mode == 'studio':
        if not was_studio and palette.dockingState == _DOCKING['floating']:
            _floating_position = (palette.left, palette.top)
        futil.log(f'Palette window: {_size_at_switch} to studio', force_console=True)
        return _dock_studio(palette, window)
    if was_studio:
        _undock_studio(palette, window)

    size = _size_after_studio = _fit(_size(window), screen)
    futil.log(f'Palette window: {_size_at_switch} to {new_mode} {size}', force_console=True)
    resizes = size != _size_at_switch
    if resizes or was_studio:
        palette.setSize(*size)
    return resizes
