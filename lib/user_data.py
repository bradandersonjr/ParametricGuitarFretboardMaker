"""
User data — where saved templates and preferences are kept.

They used to be inside the add-in's own folder. Updating means replacing that
folder, which deleted every template the user had saved. They are now in the
user's profile, and whatever an older version left behind is moved there.
"""

import shutil
import stat
import sys
import traceback
from os import environ
from pathlib import Path

import adsk.core

from .. import config
from . import fusionAddInUtils as futil

DEFAULTS_NAME = 'defaults.json'

# Where versions before 0.3.3 kept them. The add-in still ships defaults.json
# in this templates folder.
OLD_TEMPLATES_DIR = Path(config.ADDIN_ROOT) / 'templates' / 'user'
OLD_PREFERENCES_FILE = Path(config.ADDIN_ROOT) / 'preferences.json'


def _data_dir() -> Path:
    if sys.platform == 'darwin':
        root = Path.home() / 'Library' / 'Application Support'
    else:
        root = Path(environ.get('APPDATA') or Path.home())
    return root / config.DATA_VENDOR / config.DATA_DIRNAME


DATA_DIR = _data_dir()
TEMPLATES_DIR = DATA_DIR / 'templates'
PREFERENCES_FILE = DATA_DIR / 'preferences.json'


def _is_read_only(path: Path) -> bool:
    return not path.stat().st_mode & stat.S_IWUSR


def _move_template(source: Path) -> None:
    # Two different templates can share a file name, so the second is numbered.
    target = TEMPLATES_DIR / source.name
    counter = 2
    while target.exists() and target.read_bytes() != source.read_bytes():
        target = TEMPLATES_DIR / f'{source.stem}_{counter}{source.suffix}'
        counter += 1

    if not target.exists():
        # Copied before the original goes, so a failure never loses it.
        shutil.copy2(source, target)
        futil.log(f'User data: Moved {source.name} to {target}', force_console=True)
    source.chmod(stat.S_IWUSR | stat.S_IRUSR)
    source.unlink()


def _move_preferences() -> None:
    # The ones already in use win over what an older version left.
    if OLD_PREFERENCES_FILE.is_file() and not PREFERENCES_FILE.exists():
        shutil.copy2(OLD_PREFERENCES_FILE, PREFERENCES_FILE)
        OLD_PREFERENCES_FILE.unlink()
        futil.log(f'User data: Moved preferences to {DATA_DIR}', force_console=True)


def _copy_defaults() -> None:
    """Put the read-only reference copy of defaults.json beside the user's templates."""
    shipped = OLD_TEMPLATES_DIR / DEFAULTS_NAME
    copy = TEMPLATES_DIR / DEFAULTS_NAME
    if not shipped.is_file():
        return
    if copy.exists():
        # Writable means someone unlocked it to edit it, so it is theirs now.
        if not _is_read_only(copy) or copy.read_bytes() == shipped.read_bytes():
            return
        copy.chmod(stat.S_IWUSR | stat.S_IRUSR)
    shutil.copyfile(shipped, copy)
    copy.chmod(stat.S_IRUSR | stat.S_IRGRP | stat.S_IROTH)


def prepare() -> None:
    """Create the folders, and move in anything an older version saved."""
    steps = [lambda: TEMPLATES_DIR.mkdir(parents=True, exist_ok=True), _move_preferences, _copy_defaults]
    steps += [
        lambda source=source: _move_template(source)
        for source in sorted(OLD_TEMPLATES_DIR.glob('*.json'))
        if source.name != DEFAULTS_NAME
    ]
    for step in steps:
        try:
            step()
        except Exception:
            # Must not stop the add-in from loading. A file that could not be
            # moved stays where it was, and is tried again on the next start.
            futil.log(f'User data: {traceback.format_exc()}', adsk.core.LogLevels.ErrorLogLevel)
