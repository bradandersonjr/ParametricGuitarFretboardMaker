"""
Work status — tells the palette what Fusion is doing while it is busy.

Fusion rebuilds the model on the thread that also draws the palette, so nothing
in the palette can move until the rebuild ends: a spinner or a sliding bar
would freeze. Each message is therefore sent before the work it describes, and
the work waits until the palette confirms the message is on screen. It closes
only after the work has ended and Fusion and the palette both respond again.
"""

import ctypes
import json
import sys
import time

import adsk
import adsk.core

from .. import config
from . import fusionAddInUtils as futil

app = adsk.core.Application.get()

CHECK_EVENT_ID = f'{config.COMPANY_NAME}_{config.ADDIN_NAME}_workCheck'

# How long to wait for the palette before starting anyway. A closed or hidden
# palette never confirms, and that must not hold up the work.
SHOWN_TIMEOUT_SECONDS = 0.5

# Fusion counts as responding again after this many quick answers in a row.
QUICK_REPLIES = 2
QUICK_REPLY_SECONDS = 0.25
MAX_CHECKS = 10

# Windows' numbers for its standard arrow and busy cursors.
ARROW_CURSOR = 32512
BUSY_CURSOR = 32514

_last_sent_id = 0
_last_shown_id = 0
_announced = False
_working = False
_waiting = []
_check = None


def _send(action, data):
    palette = app.userInterface.palettes.itemById(config.PALETTE_ID)
    if palette:
        palette.sendInfoToHTML(action, json.dumps(data))
    return palette


def announce(title: str, detail: str = '', step: int = 1, total: int = 1) -> None:
    """Show what is about to start, and return once the palette has drawn it."""
    global _last_sent_id, _announced

    _last_sent_id += 1
    _announced = True
    palette = _send('WORK_STARTED', {
        'id': _last_sent_id, 'title': title, 'detail': detail,
        'step': step, 'total': total,
    })
    if palette and palette.isVisible:
        deadline = time.monotonic() + SHOWN_TIMEOUT_SECONDS
        while _last_shown_id < _last_sent_id and time.monotonic() < deadline:
            # Lets the palette draw, and its WORK_SHOWN reply arrive.
            adsk.doEvents()
            time.sleep(0.005)
    _set_busy_cursor(True)


def _set_busy_cursor(busy: bool) -> None:
    """Show the busy cursor, or put the arrow back if it is still showing.

    It is the one thing that keeps moving in a rebuild, because Windows draws
    it. A cursor set in the palette's CSS only appears after the freeze. A Mac
    shows its own busy cursor over a frozen app.
    """
    if sys.platform != 'win32':
        return

    # A library object of our own, so the types set here affect nobody else.
    user32 = ctypes.WinDLL('user32')
    user32.LoadCursorW.argtypes = [ctypes.c_void_p, ctypes.c_void_p]
    user32.SetCursor.argtypes = [ctypes.c_void_p]
    for function in (user32.LoadCursorW, user32.SetCursor, user32.GetCursor):
        function.restype = ctypes.c_void_p

    busy_cursor = user32.LoadCursorW(None, BUSY_CURSOR)
    if busy:
        user32.SetCursor(busy_cursor)
    elif user32.GetCursor() == busy_cursor:
        # Fusion only updates it when the mouse next moves.
        user32.SetCursor(user32.LoadCursorW(None, ARROW_CURSOR))


def on_shown(data_json: str) -> None:
    """Record the palette's confirmation that an announcement is on screen."""
    global _last_shown_id
    try:
        _last_shown_id = max(_last_shown_id, int(json.loads(data_json)['id']))
    except Exception:
        # Only costs the wait in announce().
        pass


def run(job) -> None:
    """Run a job that changes the model, then check that Fusion is back.

    The job returns True if everything it was asked to do was done.
    """
    global _working, _announced, _check

    # Waiting for the palette and importing a file both let other events in. A
    # second job waits its turn, so the message covers both.
    _waiting.append(job)
    if _working:
        return

    _working = True
    _announced = False
    _check = None
    ok = True
    start = time.monotonic()
    try:
        while _waiting:
            try:
                ok = bool(_waiting.pop(0)()) and ok
            except Exception:
                ok = False
                futil.handle_error('work_status')
    finally:
        _working = False

    if _announced:
        # Fusion still redraws the model after a job returns, and is frozen
        # while it does. This event only arrives once that is over.
        _check = {'ok': ok, 'start': start, 'end': None,
                  'asked': 0.0, 'quick': 0, 'count': 0}
        app.fireCustomEvent(CHECK_EVENT_ID)


def on_check_event(args: adsk.core.CustomEventArgs) -> None:
    """Fusion is handling events again: ask the palette to draw and answer."""
    if _check is None:
        return

    palette = app.userInterface.palettes.itemById(config.PALETTE_ID)
    _check['asked'] = time.monotonic()
    if _check['end'] is None:
        # Timed here, not when the message closes: a palette behind another
        # panel does not draw, so it cannot answer until it is back in view.
        _check['end'] = _check['asked']
    if palette and palette.isVisible:
        _send('WORK_CHECK', {})
    else:
        _finish()


def on_checked() -> None:
    """Close the message once the palette has answered quickly enough."""
    if _check is None:
        return

    quick = time.monotonic() - _check['asked'] < QUICK_REPLY_SECONDS
    _check['quick'] = _check['quick'] + 1 if quick else 0
    _check['count'] += 1
    # The limit is for a slow computer, where no answer may count as quick.
    if _check['quick'] >= QUICK_REPLIES or _check['count'] >= MAX_CHECKS:
        _finish()
    else:
        app.fireCustomEvent(CHECK_EVENT_ID)


def _finish() -> None:
    global _check
    _set_busy_cursor(False)
    _send('WORK_FINISHED', {
        'ok': _check['ok'],
        'seconds': round(_check['end'] - _check['start'], 1),
    })
    _check = None
