"""
Studio layout — hides the browser and ViewCube while the Studio palette is up.

The API has no property for the ViewCube, so this runs the commands of Fusion's
own View menu. That menu offers either Hide or Show, which is also how to tell
whether something is showing.

What was hidden is written to a file first, so that it can be brought back on
the next start if Fusion closes before Studio does.
"""

import json
import traceback

import adsk.core

from . import fusionAddInUtils as futil
from . import user_data

HIDDEN_FILE = user_data.DATA_DIR / 'studio.json'

# Show command -> hide command
_ITEMS = {
    'ShowViewCubeCommand': 'HideViewCubeCommand',
    'ShowBrowserCommand': 'HideBrowserCommand',
}

# Hidden once on entering, so that what the user brings back meanwhile stays
_is_active = False


def _load() -> list:
    """Return the show commands of everything Studio has hidden."""
    try:
        stored = json.loads(HIDDEN_FILE.read_text(encoding='utf-8'))
        return [command_id for command_id in _ITEMS if command_id in stored]
    except FileNotFoundError:
        return []
    except (OSError, ValueError, TypeError) as e:
        futil.log(f'Studio layout: Ignoring {HIDDEN_FILE}: {e}', force_console=True)
        return []


def _save(hidden: list) -> bool:
    try:
        if hidden:
            HIDDEN_FILE.parent.mkdir(parents=True, exist_ok=True)
            HIDDEN_FILE.write_text(json.dumps(hidden), encoding='utf-8')
        else:
            HIDDEN_FILE.unlink(missing_ok=True)
        return True
    except OSError as e:
        futil.log(f'Studio layout: Could not save {HIDDEN_FILE}: {e}', force_console=True)
        return False


def _is_offered(command_id: str) -> bool:
    """Return whether the View menu offers this command now."""
    definition = adsk.core.Application.get().userInterface.commandDefinitions.itemById(command_id)
    return bool(definition and definition.controlDefinition.isVisible)


def _run(command_id: str) -> None:
    try:
        adsk.core.Application.get().executeTextCommand(f'Commands.Start {command_id}')
    except Exception:
        futil.log(f'Studio layout: {command_id} failed: {traceback.format_exc()}', force_console=True)


def sync(in_studio: bool) -> bool:
    """Hide or bring back the browser and ViewCube to suit.

    Returns whether something could not be brought back yet."""
    global _is_active

    if in_studio:
        if not _is_active:
            _is_active = True
            _hide()
        return False
    _is_active = False
    return _show()


def _hide() -> None:
    showing = [show for show, hide in _ITEMS.items() if _is_offered(hide)]
    # Together with anything an earlier session left hidden
    already_hidden = _load()
    if not showing or not _save([show for show in _ITEMS if show in showing or show in already_hidden]):
        return
    for show in showing:
        _run(_ITEMS[show])


def _show() -> bool:
    hidden = _load()
    if not hidden:
        return False
    for show in hidden:
        if _is_offered(show):
            _run(show)
    # Without an open design there may be nothing to show them in
    remaining = [show for show in hidden if not _is_offered(_ITEMS[show])]
    _save(remaining)
    return bool(remaining)
