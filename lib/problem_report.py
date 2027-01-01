"""
Problem report — what the palette adds to a GitHub issue after a failed apply.

Reports are public, so this leaves out anything that identifies the user: no
document name, and no folder names, which often contain their own name.
"""

import os
import platform
import re

import adsk.core

app = adsk.core.Application.get()


def build_context(pending: dict, units: str, trace: str = '') -> dict:
    """Return the versions, what the palette asked for, and any traceback."""
    updates = pending.get('updates') or {}
    creates = pending.get('creates') or []

    sent = [f'{name} = {expr}' for name, expr in updates.items()]
    sent += [f'new: {item.get("name", "")} = {item.get("expression", "")}'
             for item in creates]
    if pending.get('radiusMode'):
        sent.append(f'radius mode = {pending["radiusMode"]}')
    if pending.get('stringType'):
        sent.append(f'string type = {pending["stringType"]}')
    sent += [f'option: {option.get("action", "")} {option.get("data", "")}'
             for option in pending.get('options') or []]

    return {
        'fusion': app.version,
        'system': platform.platform(),
        'units': units,
        'sent': sent,
        'trace': trace,
    }


def without_folders(text: str) -> str:
    """Shorten a traceback's paths to file names, and the home folder to ~."""
    text = re.sub(r'File "[^"\n]*[\\/]([^"\\/\n]+)"', r'File "\1"', text)
    home = os.path.expanduser('~')
    # An error message can quote a path with its backslashes doubled.
    for spelling in (home.replace('\\', '\\\\'), home, home.replace('\\', '/')):
        text = text.replace(spelling, '~')
    return text
