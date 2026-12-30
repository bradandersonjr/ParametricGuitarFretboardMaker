"""
Deferred operation factory — eliminates repeated queue/handler boilerplate in entry.py.

Fusion's palette incomingFromHTML handler runs on a background thread where
design modifications are not allowed. Each operation must:
  1. Parse the JSON data from the palette
  2. Store it in a pending variable
  3. Fire a custom event
  4. Handle the event on the main Fusion thread
  5. Send a result back to the palette
  6. Optionally refresh group states

This module provides a factory that generates queue/handler function pairs
from a simple configuration, replacing ~30 lines of boilerplate per operation.
"""

import json
import adsk.core
import adsk.fusion

from . import fusionAddInUtils as futil
from . import work_status
from .. import config

app = adsk.core.Application.get()


def make_deferred_op(
    event_id_suffix: str,
    action_name: str,
    handler_fn,
    result_action: str,
    work_detail: str = '',
    auto_refresh_groups: bool = True,
    palette_id: str = None,
    cmd_name: str = 'Parametric Guitar: Fretboard Maker',
):
    """Create a queue function and deferred handler for a Fusion custom event.

    Args:
        event_id_suffix: Unique suffix for the custom event ID (e.g., 'zeroFretOp').
        action_name: Human-readable name for logging (e.g., 'zero-fret toggle').
        handler_fn: Callable(design, op_data) -> dict with 'success' and 'message' keys.
        result_action: The palette action name to send results back (e.g., 'ZERO_FRET_RESULT').
        work_detail: What the palette says is happening while Fusion rebuilds.
        auto_refresh_groups: If True, sends GET_GROUP_STATES after the operation completes.
        palette_id: Palette ID to send results to. Defaults to config.PALETTE_ID.
        cmd_name: Command name for logging.

    Returns:
        tuple: (event_id, pending_holder, queue_fn, deferred_handler_fn)
            - event_id: str — register this with app.registerCustomEvent()
            - pending_holder: dict — mutable container with a 'data' key for the pending op
            - queue_fn: callable(data_json: str) — call from palette_incoming
            - deferred_handler_fn: callable(args) — register as custom event handler
    """
    _palette_id = palette_id or config.PALETTE_ID
    event_id = f'{config.COMPANY_NAME}_{config.ADDIN_NAME}_{event_id_suffix}'
    pending = {'data': None}

    def queue_fn(data_json: str):
        try:
            data = json.loads(data_json)
        except Exception as e:
            futil.log(f'{cmd_name}: Bad {action_name} data: {e}',
                      adsk.core.LogLevels.ErrorLogLevel)
            return

        futil.log(f'{cmd_name}: Queueing {action_name}')
        pending['data'] = data
        app.fireCustomEvent(event_id)

    def apply_op(op):
        palette = app.userInterface.palettes.itemById(_palette_id)
        design = adsk.fusion.Design.cast(app.activeProduct)
        if design:
            work_status.announce('Rebuilding the fretboard', work_detail)
            result = handler_fn(design, op)
        else:
            # Still reported: the button shows a spinner until a result arrives.
            result = {'success': False, 'message': 'No Fusion design is active.'}
        futil.log(f'{cmd_name}: {action_name} result: {result.get("message", "?")}')

        if palette:
            palette.sendInfoToHTML(result_action, json.dumps(result))
            if auto_refresh_groups and design:
                from . import parameter_bridge
                palette.sendInfoToHTML('PUSH_GROUP_STATES',
                                       json.dumps(parameter_bridge.build_options_payload(design)))
        return result.get('success')

    def deferred_handler_fn(args):
        op = pending['data']
        pending['data'] = None
        if op is not None:
            work_status.run(lambda: apply_op(op))

    return event_id, pending, queue_fn, deferred_handler_fn
