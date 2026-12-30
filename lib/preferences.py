"""
User preferences persistence - synced between frontend localStorage and filesystem.
Stores user settings like group order, reports precision, etc.

The file is in the user's profile, see user_data.py.
"""

import json
import os
from typing import Any, Dict
from . import fusionAddInUtils as futil
from . import user_data

PREFS_FILE = str(user_data.PREFERENCES_FILE)

# Default preferences structure
DEFAULTS: Dict[str, Any] = {
    'hideBetaDisclaimer': False,
    'reportsPrecision': 4,
    'groupOrder': [
        'general',
        'body',
        'headstock',
        'neck',
        'fretboard',
        'nut',
        'heel',
        'frets',
        'fret_markers',
        'scallops',
        'fall_away',
        'strings',
    ],
    'collapsedGroups': [],
    'hideUnusedSettings': False,
    'showPreview': True,
    'drawingStyle': 'detailed',
}

# Misspelled in the default order before 0.3.3, which put these sections last.
_RENAMED_GROUPS = {'fret-markers': 'fret_markers', 'fallaway': 'fall_away'}


def _normalize_preferences(stored: Dict[str, Any]) -> Dict[str, Any]:
    """Normalize legacy and current preference keys into the current schema."""
    normalized = DEFAULTS.copy()

    if not isinstance(stored, dict):
        return normalized

    normalized.update(stored)

    legacy_dismissed_version = stored.get('betaDisclaimerDismissedVersion')
    if isinstance(legacy_dismissed_version, str) and legacy_dismissed_version.strip():
        normalized['hideBetaDisclaimer'] = True

    normalized.pop('betaDisclaimerDismissedVersion', None)

    if isinstance(normalized['groupOrder'], list):
        normalized['groupOrder'] = [_RENAMED_GROUPS.get(group, group) for group in normalized['groupOrder']]
    return normalized


def load_preferences() -> Dict[str, Any]:
    """Load preferences from file, merging with defaults.

    Returns the merged preferences dict. If the file doesn't exist or is
    corrupted, uses defaults and writes them to the file.
    """
    prefs = DEFAULTS.copy()

    if not os.path.exists(PREFS_FILE):
        futil.log(f'Preferences file not found, creating with defaults: {PREFS_FILE}',
                  force_console=True)
        save_preferences(prefs)
        return prefs

    try:
        with open(PREFS_FILE, 'r', encoding='utf-8') as f:
            stored = json.load(f)

        if isinstance(stored, dict):
            prefs = _normalize_preferences(stored)
            futil.log(f'Loaded preferences from {PREFS_FILE}', force_console=True)
            # Persist normalized format so legacy keys are cleaned up on disk.
            save_preferences(prefs)
        else:
            futil.log('Preferences file has invalid format, using defaults',
                      force_console=True)
            save_preferences(prefs)
    except json.JSONDecodeError as e:
        futil.log(f'Failed to parse preferences file: {e}, using defaults',
                  force_console=True)
        save_preferences(prefs)
    except Exception as e:
        futil.log(f'Error reading preferences: {e}, using defaults',
                  force_console=True)
        save_preferences(prefs)

    return prefs


def save_preferences(prefs: Dict[str, Any]) -> bool:
    """Save preferences to file.

    Args:
        prefs: Dictionary of preferences to save

    Returns:
        True if successful, False otherwise
    """
    try:
        # Ensure parent directory exists
        os.makedirs(os.path.dirname(PREFS_FILE), exist_ok=True)

        normalized = _normalize_preferences(prefs)
        with open(PREFS_FILE, 'w', encoding='utf-8') as f:
            json.dump(normalized, f, indent=2)

        futil.log(f'Saved preferences to {PREFS_FILE}', force_console=True)
        return True
    except Exception as e:
        futil.log(f'Error saving preferences: {e}',
                  force_console=True)
        return False


def update_preferences(patch: Dict[str, Any]) -> Dict[str, Any]:
    """Update specific preference keys while preserving others.

    Args:
        patch: Dictionary of keys to update

    Returns:
        The updated preferences dict
    """
    prefs = load_preferences()
    prefs.update(patch)
    save_preferences(prefs)
    return prefs
