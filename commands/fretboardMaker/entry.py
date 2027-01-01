"""
Parametric Guitar: Fretboard Maker — the main toolbar command.

Palette with bidirectional communication (React UI ↔ Python bridge).
"""

import json
import webbrowser
import adsk.core
import adsk.fusion
import os
import re
import subprocess
import sys
import traceback
from datetime import date
from ...lib import fusionAddInUtils as futil
from ... import config
from ...lib import parameter_bridge
from ...lib import preferences
from ...lib import csv_converter
from ...lib import palette_window
from ...lib import studio_layout
from ...lib import work_status
from ...lib import problem_report
from ...lib import string_type
from ...lib import user_data
from ...lib.deferred_ops import make_deferred_op

app = adsk.core.Application.get()
ui = app.userInterface

# ── Command identity ────────────────────────────────────────────────
# Deliberately the add-in's own identifier rather than a minted CMD_ID.
#
# Fusion creates an entry for every loaded add-in in the ADD-INS panel, keyed
# on the add-in's ID. Registering the command under a DIFFERENT ID leaves that
# entry in place and adds a second button in Create -- which is exactly the
# duplicate this add-in showed. Registering under the SAME ID claims the
# control Fusion already made and moves it, so there is one button.
#
# GuitarEngine has always done this (ADDIN_ID = 'adskGuitarEnginePythonAddIn'
# used as both identity and command ID) and has never shown the duplicate,
# which is what identified the cause. The 'adsk<Name>PythonAddIn' spelling is
# Autodesk's own convention, and Fusion already uses this exact string for
# this add-in: its saved parameter values in NMachineSpecificOptions.xml are
# keyed 'adskFretboardPythonAddIn-<parameter>'.
#
# Changing this drops any keyboard shortcut bound to the previous ID.
CMD_ID = 'adskFretboardPythonAddIn'
CMD_NAME = 'Parametric Guitar: Fretboard Maker'
CMD_DESCRIPTION = 'Design custom guitar fretboards with precise parameter control.'

IS_PROMOTED = True

# ── UI placement ────────────────────────────────────────────────────
WORKSPACE_ID = 'FusionSolidEnvironment'
PANEL_ID = 'SolidCreatePanel'
COMMAND_BESIDE_ID = ''

# Where Fusion puts its automatic entry for a loaded add-in. Only ever swept
# for stale controls -- nothing is deliberately placed here.
ADDINS_PANEL_ID = 'SolidScriptsAddinsPanel'

# ── Icon folder ─────────────────────────────────────────────────────
ICON_FOLDER = os.path.join(
    os.path.dirname(os.path.abspath(__file__)), 'resources', ''
)

# ── Template paths ──────────────────────────────────────────────────
TEMPLATES_DIR = os.path.join(config.ADDIN_ROOT, 'templates')
PRESETS_DIR = os.path.join(config.ADDIN_ROOT, 'templates', 'presets')
USER_TEMPLATES_DIR = str(user_data.TEMPLATES_DIR)  # In the user's profile, so updates leave it alone

# ── Palette config ──────────────────────────────────────────────────
PALETTE_ID = config.PALETTE_ID
PALETTE_NAME = config.PALETTE_NAME
PALETTE_LOCAL_URL = os.path.join(
    config.ADDIN_ROOT, 'ui_dist', 'index.html'
).replace('\\', '/')
PALETTE_URL = config.PALETTE_DEV_URL or PALETTE_LOCAL_URL

# ── State ───────────────────────────────────────────────────────────
local_handlers = []
_pending_payload = None         # Payload waiting for JS 'ready' signal
_owner_document = None          # The document that owns the palette
_hidden_by_switch = False       # Hidden by leaving that document, not closed by the user

# ── Deferred apply event (unique logic — not factory-generated) ─────
_APPLY_EVENT_ID = f'{config.COMPANY_NAME}_{config.ADDIN_NAME}_applyParams'
_pending_apply = None

# ── Deferred timeline event (unique logic — not factory-generated) ──
_TIMELINE_EVENT_ID = f'{config.COMPANY_NAME}_{config.ADDIN_NAME}_timelineOp'
_pending_timeline_op = None

# ── Deferred layout event ───────────────────────────────────────────
# Hiding the browser runs a Fusion command, which must not happen inside the
# palette and document events that call for it.
_LAYOUT_EVENT_ID = f'{config.COMPANY_NAME}_{config.ADDIN_NAME}_studioLayout'


# ═══════════════════════════════════════════════════════════════════
# Factory-generated deferred operations
# ═══════════════════════════════════════════════════════════════════

def _hole_handler(design, op):
    return parameter_bridge.remap_hole_to_selection_set(
        design, op.get('holeName', ''), op.get('selectionSetName', ''))

def _zero_fret_handler(design, op):
    return parameter_bridge.toggle_zero_fret(design, op.get('enabled', False))

def _blind_frets_handler(design, op):
    return parameter_bridge.toggle_blind_frets(design, op.get('enabled', False))

def _heel_curve_handler(design, op):
    return parameter_bridge.toggle_heel_curve(design, op.get('enabled', False))


# Each make_deferred_op returns (event_id, pending_holder, queue_fn, handler_fn)
_HOLE_EVENT_ID, _hole_pending, _queue_hole_op, _deferred_hole_handler = make_deferred_op(
    'holePositionOp', 'hole remap', _hole_handler, 'HOLE_POSITION_RESULT', 'Moving the fret markers')

_ZERO_FRET_EVENT_ID, _zf_pending, _queue_zero_fret_op, _deferred_zero_fret_handler = make_deferred_op(
    'zeroFretOp', 'zero-fret toggle', _zero_fret_handler, 'ZERO_FRET_RESULT', 'Switching Zero Fret')

_BLIND_FRETS_EVENT_ID, _bf_pending, _queue_blind_frets_op, _deferred_blind_frets_handler = make_deferred_op(
    'blindFretsOp', 'blind-frets toggle', _blind_frets_handler, 'BLIND_FRETS_RESULT', 'Switching Blind Frets')

_HEEL_CURVE_EVENT_ID, _hc_pending, _queue_heel_curve_op, _deferred_heel_curve_handler = make_deferred_op(
    'heelCurveOp', 'heel curve toggle', _heel_curve_handler, 'HEEL_CURVE_RESULT', 'Switching Heel Curve')

# All factory-generated event IDs for bulk registration/unregistration
_FACTORY_EVENTS = [
    (_HOLE_EVENT_ID, _deferred_hole_handler),
    (_ZERO_FRET_EVENT_ID, _deferred_zero_fret_handler),
    (_BLIND_FRETS_EVENT_ID, _deferred_blind_frets_handler),
    (_HEEL_CURVE_EVENT_ID, _deferred_heel_curve_handler),
]

# Palette action → queue function mapping for factory-generated ops
_ACTION_HANDLERS = {
    'REMAP_HOLE_TO_SELECTION_SET': _queue_hole_op,
    'TOGGLE_ZERO_FRET': _queue_zero_fret_op,
    'TOGGLE_BLIND_FRETS': _queue_blind_frets_op,
    'TOGGLE_HEEL_CURVE': _queue_heel_curve_op,
}

# The same actions when they were picked before importing, with the option's name
_OPTION_HANDLERS = {
    'REMAP_HOLE_TO_SELECTION_SET': (_hole_handler, 'Markers'),
    'TOGGLE_ZERO_FRET': (_zero_fret_handler, 'Zero Fret'),
    'TOGGLE_BLIND_FRETS': (_blind_frets_handler, 'Blind Frets'),
    'TOGGLE_HEEL_CURVE': (_heel_curve_handler, 'Heel Curve'),
}


# ═══════════════════════════════════════════════════════════════════
# Start / Stop
# ═══════════════════════════════════════════════════════════════════

def start(is_startup=False):
    """Register the toolbar button when the add-in starts."""

    # Before anything reads preferences or lists templates
    user_data.prepare()

    # Clean up any stale control/definition from a previous run.
    workspace = ui.workspaces.itemById(WORKSPACE_ID)
    panel = workspace.toolbarPanels.itemById(PANEL_ID)

    # Swept across every panel, not just Create. CMD_ID is now the add-in's own
    # identifier, so a control under it can also exist in the ADD-INS panel --
    # that is the whole point of the change, and a Create-only sweep would walk
    # straight past it and leave the duplicate behind.
    for stale_panel_id in (PANEL_ID, ADDINS_PANEL_ID):
        stale_panel = ui.allToolbarPanels.itemById(stale_panel_id)
        if not stale_panel:
            continue
        stale_control = stale_panel.controls.itemById(CMD_ID)
        if stale_control:
            stale_control.deleteMe()

    existing_def = ui.commandDefinitions.itemById(CMD_ID)
    if existing_def:
        existing_def.deleteMe()

    cmd_def = ui.commandDefinitions.addButtonDefinition(
        CMD_ID, CMD_NAME, CMD_DESCRIPTION, ICON_FOLDER
    )
    futil.add_handler(cmd_def.commandCreated, command_created)
    control = panel.controls.addCommand(cmd_def, COMMAND_BESIDE_ID if COMMAND_BESIDE_ID else '', False)
    control.isPromoted = IS_PROMOTED

    # Listen for document activation changes
    futil.add_handler(app.documentActivated, on_document_activated)

    # Register manual deferred events
    apply_event = app.registerCustomEvent(_APPLY_EVENT_ID)
    futil.add_handler(apply_event, _deferred_apply_handler)

    timeline_event = app.registerCustomEvent(_TIMELINE_EVENT_ID)
    futil.add_handler(timeline_event, _deferred_timeline_handler)

    layout_event = app.registerCustomEvent(_LAYOUT_EVENT_ID)
    futil.add_handler(layout_event, _deferred_layout_handler)
    # In case Fusion closed while Studio had the browser hidden
    _queue_layout()

    check_event = app.registerCustomEvent(work_status.CHECK_EVENT_ID)
    futil.add_handler(check_event, work_status.on_check_event)

    # Register all factory-generated deferred events
    for event_id, handler_fn in _FACTORY_EVENTS:
        evt = app.registerCustomEvent(event_id)
        futil.add_handler(evt, handler_fn)

    # Show welcome message when manually run, but not on Fusion startup
    if not is_startup:
        ui.messageBox(
            f'<b>{CMD_NAME}</b> has been added to the <b>SOLID</b> tab under the <b>CREATE</b> drop-down menu.<br><br>'
            'Click the button to:<br>'
            '  • Design <i>custom guitar fretboards</i><br>'
            '  • Control <i>every fret</i> with <b>precise parameters</b><br>'
            '  • Save and load <i>templates</i> for your favorite designs',
            CMD_NAME
        )
        futil.log(f'{CMD_NAME}: Welcome message shown (manual run)')
    else:
        futil.log(f'{CMD_NAME}: Skipping welcome message (application startup)')


def stop():
    """Remove the toolbar button and palette when the add-in stops."""
    # Both panels, matching start(): the control can be in either, and leaving
    # one behind is what makes a stopped add-in still show a dead button.
    for panel_id in (PANEL_ID, ADDINS_PANEL_ID):
        panel = ui.allToolbarPanels.itemById(panel_id)
        if not panel:
            continue
        command_control = panel.controls.itemById(CMD_ID)
        if command_control:
            command_control.deleteMe()

    command_definition = ui.commandDefinitions.itemById(CMD_ID)
    if command_definition:
        command_definition.deleteMe()

    palette = ui.palettes.itemById(PALETTE_ID)
    if palette:
        palette.deleteMe()

    try:
        studio_layout.sync(False)
    except Exception:
        futil.log(f'{CMD_NAME}: Could not restore the layout: {traceback.format_exc()}',
                  adsk.core.LogLevels.ErrorLogLevel)

    # Unregister manual deferred events
    app.unregisterCustomEvent(_APPLY_EVENT_ID)
    app.unregisterCustomEvent(_TIMELINE_EVENT_ID)
    app.unregisterCustomEvent(_LAYOUT_EVENT_ID)
    app.unregisterCustomEvent(work_status.CHECK_EVENT_ID)

    # Unregister all factory-generated deferred events
    for event_id, _ in _FACTORY_EVENTS:
        app.unregisterCustomEvent(event_id)


# ═══════════════════════════════════════════════════════════════════
# Command event handlers
# ═══════════════════════════════════════════════════════════════════

def command_created(args: adsk.core.CommandCreatedEventArgs):
    """Called when the command button is clicked."""
    futil.log(f'{CMD_NAME}: Command Created')
    cmd = args.command
    futil.add_handler(cmd.execute, command_execute, local_handlers=local_handlers)
    futil.add_handler(cmd.destroy, command_destroy, local_handlers=local_handlers)


def command_execute(args: adsk.core.CommandEventArgs):
    """Open the palette — import happens when user applies."""
    futil.log(f'{CMD_NAME}: Command Execute')
    global _owner_document

    try:
        design = adsk.fusion.Design.cast(app.activeProduct)
        if not design:
            ui.messageBox('A Fusion Design must be active to use Parametric Guitar: Fretboard Maker.')
            return

        fingerprint = parameter_bridge.get_fingerprint(design)
        if fingerprint is not None:
            futil.log(f'{CMD_NAME}: Design fingerprint detected — loading live parameters')
            payload = parameter_bridge.build_ui_payload(design)
        else:
            futil.log(f'{CMD_NAME}: No fingerprint found — this is a new design')
            payload = parameter_bridge.build_schema_payload(design)

        if payload is None:
            ui.messageBox('Failed to build parameter payload. Check the schema file.')
            return

        _show_palette(payload)
    except Exception as e:
        futil.log(f'{CMD_NAME}: command_execute error: {e}', adsk.core.LogLevels.ErrorLogLevel)
        ui.messageBox(f'Error opening palette: {str(e)}', CMD_NAME)


def command_destroy(args: adsk.core.CommandEventArgs):
    """Clean up local handlers when the command ends."""
    futil.log(f'{CMD_NAME}: Command Destroy')
    global local_handlers
    local_handlers = []


# ═══════════════════════════════════════════════════════════════════
# Palette lifecycle
# ═══════════════════════════════════════════════════════════════════

def _show_palette(payload):
    """Create or show the palette and send parameter data."""
    global _pending_payload, _owner_document, _hidden_by_switch

    _hidden_by_switch = False

    design = adsk.fusion.Design.cast(app.activeProduct)
    if design:
        _owner_document = design.parentDocument

    palette = ui.palettes.itemById(PALETTE_ID)
    is_new = palette is None

    if is_new:
        width, height = palette_window.opening_size()
        palette = ui.palettes.add(
            id=PALETTE_ID,
            name=PALETTE_NAME,
            htmlFileURL=PALETTE_URL,
            isVisible=True,
            showCloseButton=True,
            isResizable=True,
            width=width,
            height=height,
            useNewWebBrowser=True
        )
        futil.add_handler(palette.closed, palette_closed)
        futil.add_handler(palette.incomingFromHTML, palette_incoming)
        futil.log(f'{CMD_NAME}: Created palette')
        palette_window.restore(palette)
    else:
        # Shown wherever the user left it, docked or floating
        palette.isVisible = True
        palette_window.record(palette)

    if is_new:
        _pending_payload = payload
        futil.log(f'{CMD_NAME}: Waiting for JS ready signal...')
    else:
        palette.sendInfoToHTML('PALETTE_RESHOWN', '{}')
        _push_theme(palette)
        _push_preferences(palette)
        _push_palette_size(palette)
        _send_payload(palette, payload)
    _queue_layout()


def _send_payload(palette, payload):
    """Send the parameter payload to the JS UI."""
    data_json = json.dumps(payload)
    palette.sendInfoToHTML('PUSH_MODEL_STATE', data_json)
    futil.log(f'{CMD_NAME}: Sent payload to palette '
              f'({sum(len(g["parameters"]) for g in payload["groups"])} params)')


def palette_closed(args: adsk.core.UserInterfaceGeneralEventArgs):
    """Called when the user closes the palette."""
    futil.log(f'{CMD_NAME}: Palette closed')
    _queue_layout('closed')


def _close_palette():
    """Hide the palette."""
    palette = ui.palettes.itemById(PALETTE_ID)
    if palette:
        palette.isVisible = False
        _queue_layout()


# ═══════════════════════════════════════════════════════════════════
# Palette message router
# ═══════════════════════════════════════════════════════════════════

def palette_incoming(args: adsk.core.HTMLEventArgs):
    """Handle messages from the JS palette UI."""
    action = args.action
    futil.log(f'{CMD_NAME}: Palette incoming — action: {action}')

    # Check factory-generated handlers first
    if action in _ACTION_HANDLERS:
        _ACTION_HANDLERS[action](args.data)
        return

    if action == 'ready':
        _on_palette_ready()

    elif action == 'GET_MODEL_STATE':
        _on_refresh_request()

    elif action == 'WORK_SHOWN':
        work_status.on_shown(args.data)

    elif action == 'WORK_CHECKED':
        work_status.on_checked()

    elif action == 'APPLY_PARAMS':
        _on_apply_params(args.data)

    elif action == 'cancel':
        _close_palette()

    elif action == 'RESIZE_PALETTE':
        _on_resize_palette(args.data)

    elif action == 'PALETTE_RESIZED':
        _on_palette_resized()

    elif action == 'OPEN_URL':
        _on_open_url(args.data)

    elif action == 'OPEN_TEMPLATES_FOLDER':
        _on_open_templates_folder()

    elif action == 'GET_TEMPLATES':
        _on_get_templates()

    elif action == 'SAVE_TEMPLATE':
        _on_save_template(args.data)

    elif action == 'DELETE_TEMPLATE':
        _on_delete_template(args.data)

    elif action == 'LOAD_TEMPLATE':
        _on_load_template(args.data)

    elif action == 'IMPORT_SHARE':
        _on_import_share(args.data)

    elif action == 'IMPORT_CSV':
        _on_import_csv(args.data)

    elif action == 'SET_PARAM_CATEGORY':
        _on_set_param_category(args.data)

    elif action == 'EDIT_PARAM':
        _on_edit_param(args.data)

    elif action == 'DELETE_PARAM':
        _on_delete_param(args.data)

    elif action == 'GET_GROUP_STATES':
        _on_get_group_states()

    elif action == 'APPLY_TIMELINE_CHANGES':
        _queue_timeline_op('APPLY_TIMELINE_CHANGES', args.data)

    elif action == 'GET_PREFERENCES':
        _on_get_preferences()

    elif action == 'SAVE_PREFERENCES':
        _on_save_preferences(args.data)

    elif action == 'response':
        pass  # Fusion internal acknowledgment — ignore

    else:
        futil.log(f'{CMD_NAME}: Unknown palette action: {action}')


# ═══════════════════════════════════════════════════════════════════
# Palette ready / refresh
# ═══════════════════════════════════════════════════════════════════

def _get_fusion_theme() -> str:
    """Returns the palette theme name matching Fusion's UI theme.

    Fusion has three themes but the Python API only knows two of them.
    UserInterfaceThemes defines LightGray=1, DarkBlue=2 and Device=4 -- there
    is no DarkGray member, because Dark Gray is the hidden 'weave-dark-gray'
    theme, settable from the text command but absent from the enum. Testing
    for themes.DarkGrayUserInterfaceTheme raises AttributeError and, if that
    is swallowed, silently returns Dark Blue for a Dark Gray user. That is
    exactly the mismatch this function exists to prevent, so the hidden theme
    is read first, from the same place the add-in that sets it writes to:

        Options.Get WeaveTheme  ->  'weave-dark-gray' | 'weave-dark' | ...

    The enum is the fallback, and handles Device by way of
    activeUserInterfaceTheme, which resolves it to the theme actually in use.
    """
    # The hidden theme, which the enum cannot express.
    try:
        raw = app.executeTextCommand('Options.Get WeaveTheme') or ''
        weave = raw.strip().strip('\'"').lower()
        if 'gray' in weave or 'grey' in weave:
            return 'dark-gray'
        if 'dark' in weave:
            return 'dark-blue'
        if 'light' in weave:
            return 'light'
    except Exception:
        # Undocumented and may be renamed; fall through to the supported API.
        pass

    try:
        prefs = app.preferences.generalPreferences
        themes = adsk.core.UserInterfaceThemes
        # activeUserInterfaceTheme resolves Device to the theme really in use;
        # it is the newer property, so fall back if it is not present.
        value = getattr(prefs, 'activeUserInterfaceTheme', None)
        if value is None:
            value = prefs.userInterfaceTheme
    except Exception:
        return 'dark-blue'

    if value == themes.LightGrayUserInterfaceTheme:
        return 'light'

    return 'dark-blue'


def _push_theme(palette):
    """Tells the UI which Fusion theme to render.

    Fusion raises no event when the user changes theme, so this is sent on
    every ready and re-show rather than once: re-opening the palette is what
    picks up a change made while it was closed.
    """
    try:
        theme = _get_fusion_theme()
        palette.sendInfoToHTML('PUSH_THEME', json.dumps({'theme': theme}))
        # Logged because the detection reads an undocumented text command, so
        # the Text Command window is where a wrong answer becomes visible.
        futil.log(f'{CMD_NAME}: theme -> {theme}')
    except Exception:
        # A palette that cannot be told its theme still renders, in Dark Blue.
        futil.log(f'{CMD_NAME}: could not push theme')


def _on_palette_ready():
    """Called when the JS UI signals it has finished loading."""
    global _pending_payload
    _pending_payload = None
    palette = ui.palettes.itemById(PALETTE_ID)
    if not palette:
        futil.log(f'{CMD_NAME}: _on_palette_ready — no palette found!')
        return

    _push_theme(palette)
    _push_preferences(palette)
    _push_palette_size(palette)

    design = adsk.fusion.Design.cast(app.activeProduct)
    if design:
        fingerprint = parameter_bridge.get_fingerprint(design)
        if fingerprint is not None:
            payload = parameter_bridge.build_ui_payload(design)
        else:
            payload = parameter_bridge.build_schema_payload(design)
        if payload:
            _send_payload(palette, payload)
            futil.log(f'{CMD_NAME}: Sent fresh payload on palette ready')


def _on_refresh_request():
    """Called when the UI requests a fresh read of the model state."""
    design = adsk.fusion.Design.cast(app.activeProduct)
    if not design:
        return

    fingerprint = parameter_bridge.get_fingerprint(design)
    has_fingerprint = fingerprint is not None and fingerprint != ''

    if not has_fingerprint:
        payload = parameter_bridge.build_schema_payload(design)
    else:
        payload = parameter_bridge.build_ui_payload(design)

    if payload:
        palette = ui.palettes.itemById(PALETTE_ID)
        if palette:
            _send_payload(palette, payload)


# ═══════════════════════════════════════════════════════════════════
# Palette size handlers
# ═══════════════════════════════════════════════════════════════════

def _push_palette_size(palette, resizes=False):
    """Tell the page which size is in use, and whether it is about to change."""
    palette.sendInfoToHTML('PALETTE_SIZE', json.dumps({'mode': palette_window.mode(), 'resizes': resizes}))


def _on_resize_palette(data_json):
    """Switch to the size chosen with the buttons on the page."""
    palette = ui.palettes.itemById(PALETTE_ID)
    if not palette:
        return
    try:
        request = json.loads(data_json)
        resizes = palette_window.switch_mode(palette, request['mode'], request.get('screen'))
        _push_palette_size(palette, resizes)
        _queue_layout()
    except Exception:
        futil.log(f'{CMD_NAME}: Could not resize the palette: {traceback.format_exc()}',
                  adsk.core.LogLevels.ErrorLogLevel)


def _on_palette_resized():
    """Remember the size after the user, or Fusion, changed it."""
    palette = ui.palettes.itemById(PALETTE_ID)
    if palette:
        palette_window.settle(palette)


def _queue_layout(info=''):
    """Have the browser and ViewCube hidden or shown to suit the palette."""
    app.fireCustomEvent(_LAYOUT_EVENT_ID, info)


def _deferred_layout_handler(args: adsk.core.CustomEventArgs):
    """Hide the browser and ViewCube only while the Studio palette is showing."""
    info = args.additionalInfo
    palette = ui.palettes.itemById(PALETTE_ID)
    in_studio = bool(info != 'closed' and palette and palette.isVisible and palette_window.mode() == 'studio')
    # Once more shortly after, in case Fusion had yet to catch up. Failing
    # that, the next document to open tries again.
    if studio_layout.sync(in_studio) and info != 'again':
        _queue_layout('again')


# ═══════════════════════════════════════════════════════════════════
# Preferences handlers
# ═══════════════════════════════════════════════════════════════════

def _push_preferences(palette):
    """Push current preferences to the UI palette."""
    try:
        prefs = preferences.load_preferences()
        data_json = json.dumps(prefs)
        palette.sendInfoToHTML('PREFERENCES_LOADED', data_json)
        futil.log(f'{CMD_NAME}: Pushed preferences to UI', force_console=True)
    except Exception as e:
        futil.log(f'{CMD_NAME}: Error pushing preferences: {e}',
                  adsk.core.LogLevels.ErrorLogLevel)


def _on_get_preferences():
    """Send current preferences to the UI."""
    palette = ui.palettes.itemById(PALETTE_ID)
    if palette:
        _push_preferences(palette)


def _on_save_preferences(data_json):
    """Save preferences from the UI to file."""
    try:
        data = json.loads(data_json)
        success = preferences.save_preferences(data)
        palette = ui.palettes.itemById(PALETTE_ID)
        if palette:
            response = {'success': success}
            palette.sendInfoToHTML('PREFERENCES_SAVED', json.dumps(response))
            futil.log(f'{CMD_NAME}: Saved preferences', force_console=True)
    except Exception as e:
        futil.log(f'{CMD_NAME}: Error saving preferences: {e}',
                  adsk.core.LogLevels.ErrorLogLevel)


# ═══════════════════════════════════════════════════════════════════
# URL / folder handlers
# ═══════════════════════════════════════════════════════════════════

def _on_open_url(data_json):
    """Open a URL in the default browser."""
    try:
        data = json.loads(data_json)
        url = data.get('url')
        if url:
            webbrowser.open(url)
            futil.log(f'{CMD_NAME}: Opened URL: {url}')
    except Exception as e:
        futil.log(f'{CMD_NAME}: Error opening URL: {e}',
                  adsk.core.LogLevels.ErrorLogLevel)


def _on_open_templates_folder():
    """Open the user templates folder in Explorer or Finder."""
    os.makedirs(USER_TEMPLATES_DIR, exist_ok=True)
    try:
        if sys.platform == 'darwin':
            # os.startfile only exists on Windows.
            subprocess.run(['open', USER_TEMPLATES_DIR], check=True)
        else:
            os.startfile(USER_TEMPLATES_DIR)
        futil.log(f'{CMD_NAME}: Opened templates folder: {USER_TEMPLATES_DIR}')
    except Exception as e:
        futil.log(f'{CMD_NAME}: Error opening templates folder: {e}',
                  adsk.core.LogLevels.ErrorLogLevel)


# ═══════════════════════════════════════════════════════════════════
# Template management
# ═══════════════════════════════════════════════════════════════════

def _load_template_file(filepath):
    """Load a template JSON file and return the dict, or None on error."""
    try:
        with open(filepath, 'r', encoding='utf-8') as f:
            return json.load(f)
    except Exception as e:
        futil.log(f'{CMD_NAME}: Failed to read template {filepath}: {e}',
                  adsk.core.LogLevels.ErrorLogLevel)
        return None


def _scan_template_dir(directory, is_readonly, is_metric, schema_version):
    """Scan a directory for .json template files and return a list of template dicts."""
    if not os.path.isdir(directory):
        return []

    templates = []
    for fname in sorted(os.listdir(directory)):
        if not fname.endswith('.json'):
            continue
        data = _load_template_file(os.path.join(directory, fname))
        if not data:
            continue

        description = (data.get('description_metric', '') if is_metric and 'description_metric' in data
                       else data.get('description', ''))

        templates.append({
            'id': fname[:-5],
            'name': data.get('name', fname[:-5]),
            'description': description,
            'createdAt': data.get('createdAt', ''),
            'schemaVersion': data.get('schemaVersion', schema_version),
            'readonly': is_readonly,
            'stringType': data.get('stringType'),
            'parameters': data.get('parameters', {}),
        })
    return templates


def _build_template_list():
    """Scan preset and user template dirs and return PUSH_TEMPLATES payload."""
    schema_version = '0.3.1'
    try:
        schema = parameter_bridge.load_schema()
        if schema:
            schema_version = schema.get('schemaVersion', schema_version)
    except Exception:
        pass

    design = adsk.fusion.Design.cast(app.activeProduct)
    doc_unit = parameter_bridge.get_document_unit(design) if design else 'in'
    is_metric = parameter_bridge.is_metric_length_unit(doc_unit)

    os.makedirs(USER_TEMPLATES_DIR, exist_ok=True)
    presets = _scan_template_dir(PRESETS_DIR, True, is_metric, schema_version)
    user_templates = _scan_template_dir(USER_TEMPLATES_DIR, False, is_metric, schema_version)

    return {'presets': presets, 'userTemplates': user_templates}


def _on_get_templates():
    """Send the current template list to the UI."""
    payload = _build_template_list()
    palette = ui.palettes.itemById(PALETTE_ID)
    if palette:
        palette.sendInfoToHTML('PUSH_TEMPLATES', json.dumps(payload))
    futil.log(f'{CMD_NAME}: Sent template list '
              f'({len(payload["presets"])} presets, {len(payload["userTemplates"])} user)')


def _template_save_path(name: str, replace_id: str) -> str:
    """Return the file to save a template in: the one it replaces, or an unused one."""
    if replace_id:
        filepath = os.path.join(USER_TEMPLATES_DIR, f'{os.path.basename(replace_id)}.json')
        # Read-only files cannot be replaced, so those get a new one as well.
        if os.access(filepath, os.W_OK):
            return filepath

    slug = re.sub(r'[^\w\s-]', '', name.lower())
    slug = re.sub(r'[\s-]+', '_', slug).strip('_') or 'template'
    filepath = os.path.join(USER_TEMPLATES_DIR, f'{slug}.json')
    counter = 2
    while os.path.exists(filepath):
        filepath = os.path.join(USER_TEMPLATES_DIR, f'{slug}_{counter}.json')
        counter += 1
    return filepath


def _on_save_template(data_json):
    """Save a user template to USER_TEMPLATES_DIR."""
    try:
        data = json.loads(data_json)
    except Exception as e:
        futil.log(f'{CMD_NAME}: Bad SAVE_TEMPLATE data: {e}',
                  adsk.core.LogLevels.ErrorLogLevel)
        return

    name = data.get('name', '').strip()
    if not name:
        futil.log(f'{CMD_NAME}: SAVE_TEMPLATE — name is required',
                  adsk.core.LogLevels.WarningLogLevel)
        return

    template = {
        'name': name,
        'description': data.get('description', ''),
        'createdAt': str(date.today()),
        'schemaVersion': data.get('schemaVersion', '0.3.0'),
        'stringType': data.get('stringType', 'auto'),
        'parameters': data.get('parameters', {}),
    }

    os.makedirs(USER_TEMPLATES_DIR, exist_ok=True)
    # The palette asks before it sends an ID to replace.
    filepath = _template_save_path(name, data.get('replaceId', ''))

    try:
        with open(filepath, 'w', encoding='utf-8') as f:
            json.dump(template, f, indent=2)
        futil.log(f'{CMD_NAME}: Saved template "{name}" → {filepath}')
    except Exception as e:
        futil.log(f'{CMD_NAME}: Failed to save template: {e}',
                  adsk.core.LogLevels.ErrorLogLevel)
        return

    _on_get_templates()


def _on_delete_template(data_json):
    """Delete a user template file."""
    try:
        data = json.loads(data_json)
    except Exception as e:
        futil.log(f'{CMD_NAME}: Bad DELETE_TEMPLATE data: {e}',
                  adsk.core.LogLevels.ErrorLogLevel)
        return

    template_id = data.get('id', '')
    if not template_id:
        return

    safe_id = os.path.basename(template_id)
    filepath = os.path.join(USER_TEMPLATES_DIR, f'{safe_id}.json')

    if not os.path.abspath(filepath).startswith(os.path.abspath(USER_TEMPLATES_DIR)):
        futil.log(f'{CMD_NAME}: DELETE_TEMPLATE path traversal blocked: {template_id}',
                  adsk.core.LogLevels.WarningLogLevel)
        return

    if os.path.isfile(filepath):
        try:
            os.remove(filepath)
            futil.log(f'{CMD_NAME}: Deleted template: {filepath}')
        except Exception as e:
            futil.log(f'{CMD_NAME}: Failed to delete template: {e}',
                      adsk.core.LogLevels.ErrorLogLevel)
    else:
        futil.log(f'{CMD_NAME}: DELETE_TEMPLATE — file not found: {filepath}',
                  adsk.core.LogLevels.WarningLogLevel)

    _on_get_templates()


# ═══════════════════════════════════════════════════════════════════
# Template loading / importing
# ═══════════════════════════════════════════════════════════════════

def _build_template_payload(parameters: dict, mode: str, template_name: str = '', strings=None):
    """Build a model-state payload from schema defaults merged with parameter overrides."""
    schema = parameter_bridge.load_schema()
    if schema is None:
        return None

    design = adsk.fusion.Design.cast(app.activeProduct)
    doc_unit = parameter_bridge.get_document_unit(design) if design else 'in'
    is_metric = parameter_bridge.is_metric_length_unit(doc_unit)

    fingerprint = parameter_bridge.get_fingerprint(design) if design else None

    groups = []
    for group_def in schema.get('groups', []):
        group = {
            'id': group_def['id'],
            'label': group_def['label'],
            'order': group_def.get('order', 0),
            'parameters': [],
        }
        for param_def in group_def.get('parameters', []):
            if not param_def.get('editable', True):
                continue
            name = param_def['name']
            unit_kind = param_def.get('unitKind', 'length')
            if is_metric and unit_kind == 'length':
                metric_key = f'{name}_metric'
                expr = parameters.get(metric_key) or parameters.get(name) or param_def.get('defaultMetric') or param_def.get('default', '')
            else:
                expr = parameters.get(name, param_def.get('default', ''))
            try:
                numeric_value = float(expr) if expr else None
            except (ValueError, TypeError):
                numeric_value = None
            group['parameters'].append({
                'name': name,
                'label': param_def.get('label', name),
                'unitKind': unit_kind,
                'controlType': param_def.get('controlType', 'number'),
                'default': param_def.get('default', ''),
                'defaultMetric': param_def.get('defaultMetric'),
                'min': param_def.get('min'),
                'max': param_def.get('max'),
                'minMetric': param_def.get('minMetric'),
                'maxMetric': param_def.get('maxMetric'),
                'step': param_def.get('step'),
                'stepMetric': param_def.get('stepMetric'),
                'description': param_def.get('description', ''),
                'tooltip': param_def.get('tooltip'),
                'expression': expr,
                'value': numeric_value,
                'unit': parameter_bridge.get_unit_symbol(unit_kind, doc_unit),
            })
        groups.append(group)

    groups.sort(key=lambda g: g['order'])
    parameter_bridge.describe_use(groups, design)

    return {
        'schemaVersion': schema.get('schemaVersion', 'unknown'),
        'templateVersion': schema.get('templateVersion', 'unknown'),
        'groups': groups,
        'missing': [],
        'extra': [],
        'mode': mode,
        'templateName': template_name,
        'stringType': strings,
        'documentUnit': doc_unit,
        'fingerprint': fingerprint,
        'hasFingerprint': bool(fingerprint),
        'extraParams': [],
    }


def _on_load_template(data_json):
    """Load a template and push its parameter values to the UI."""
    try:
        data = json.loads(data_json)
    except Exception as e:
        futil.log(f'{CMD_NAME}: Bad LOAD_TEMPLATE data: {e}',
                  adsk.core.LogLevels.ErrorLogLevel)
        return

    template_id = data.get('id', '')
    is_readonly = data.get('readonly', False)

    safe_id = os.path.basename(template_id)
    base_dir = PRESETS_DIR if is_readonly else USER_TEMPLATES_DIR
    filepath = os.path.join(base_dir, f'{safe_id}.json')

    if not os.path.isfile(filepath):
        futil.log(f'{CMD_NAME}: LOAD_TEMPLATE — file not found: {filepath}',
                  adsk.core.LogLevels.WarningLogLevel)
        return

    template = _load_template_file(filepath)
    if not template:
        return

    parameters = template.get('parameters', {})
    payload = _build_template_payload(parameters, mode='template', template_name=template.get('name', ''),
                                      strings=template.get('stringType'))
    if payload is None:
        return

    palette = ui.palettes.itemById(PALETTE_ID)
    if palette:
        palette.sendInfoToHTML('PUSH_MODEL_STATE', json.dumps(payload))
    futil.log(f'{CMD_NAME}: Loaded template "{template.get("name")}" ({len(parameters)} params)')


def _on_import_share(data_json):
    """Import parameters from a share string and push to the UI."""
    try:
        data = json.loads(data_json)
    except Exception as e:
        futil.log(f'{CMD_NAME}: Bad IMPORT_SHARE data: {e}',
                  adsk.core.LogLevels.ErrorLogLevel)
        return

    parameters = data.get('parameters', {})
    if not parameters:
        futil.log(f'{CMD_NAME}: IMPORT_SHARE — no parameters provided',
                  adsk.core.LogLevels.WarningLogLevel)
        return

    payload = _build_template_payload(parameters, mode='imported', strings=data.get('stringType'))
    if payload is None:
        return

    palette = ui.palettes.itemById(PALETTE_ID)
    if palette:
        palette.sendInfoToHTML('PUSH_MODEL_STATE', json.dumps(payload))
    futil.log(f'{CMD_NAME}: Imported share data ({len(parameters)} params)')


def _on_import_csv(data_json):
    """Import templates from CSV content and save them as user templates."""
    try:
        data = json.loads(data_json)
    except Exception as e:
        futil.log(f'{CMD_NAME}: Bad IMPORT_CSV data: {e}',
                  adsk.core.LogLevels.ErrorLogLevel)
        return

    csv_content = data.get('csv', '')
    if not csv_content:
        futil.log(f'{CMD_NAME}: IMPORT_CSV — no CSV content provided',
                  adsk.core.LogLevels.WarningLogLevel)
        return

    try:
        templates = csv_converter.csv_to_templates(csv_content)
    except ValueError as e:
        futil.log(f'{CMD_NAME}: CSV parsing failed: {e}',
                  adsk.core.LogLevels.ErrorLogLevel)
        return

    # Save each template as a user template
    os.makedirs(USER_TEMPLATES_DIR, exist_ok=True)
    saved_count = 0

    for template in templates:
        template_name = template.get('name', '').strip()
        if not template_name:
            continue

        # Create a safe filename (use name as ID, sanitized)
        safe_name = re.sub(r'[^\w\s-]', '', template_name)[:50].strip()
        if not safe_name:
            safe_name = f'template_{saved_count + 1}'

        template_data = {
            'name': template_name,
            'description': template.get('description', ''),
            'schemaVersion': '0.3.0',
            'parameters': template.get('parameters', {}),
        }

        filepath = os.path.join(USER_TEMPLATES_DIR, f'{safe_name}.json')
        try:
            with open(filepath, 'w', encoding='utf-8') as f:
                json.dump(template_data, f, indent=2, ensure_ascii=False)
            saved_count += 1
        except Exception as e:
            futil.log(f'{CMD_NAME}: Failed to save template "{template_name}": {e}',
                      adsk.core.LogLevels.WarningLogLevel)

    futil.log(f'{CMD_NAME}: Imported {saved_count}/{len(templates)} templates from CSV')


# ═══════════════════════════════════════════════════════════════════
# Apply parameters (deferred — unique logic, not factory-generated)
# ═══════════════════════════════════════════════════════════════════

def _on_apply_params(data_json):
    """Queue parameter application — fires custom event for main thread."""
    global _pending_apply

    try:
        _pending_apply = json.loads(data_json)
    except Exception as e:
        futil.log(f'{CMD_NAME}: Bad APPLY_PARAMS data: {e}',
                  adsk.core.LogLevels.ErrorLogLevel)
        return

    app.fireCustomEvent(_APPLY_EVENT_ID)


def _apply_failure(message: str) -> dict:
    """Return an apply result that reports a single error."""
    futil.log(f'{CMD_NAME}: {message}', adsk.core.LogLevels.ErrorLogLevel)
    return {'updated': 0, 'created': 0, 'errors': [message]}


def _deferred_apply_handler(args: adsk.core.CustomEventArgs):
    """Runs on the Fusion main thread — applies the pending change and reports back."""
    global _pending_apply

    pending = _pending_apply
    _pending_apply = None

    if pending is not None:
        work_status.run(lambda: _apply_and_report(pending))


def _apply_and_report(pending: dict) -> bool:
    """Apply a pending change, then send the palette the result and the new values."""
    trace = ''
    try:
        result = _apply_pending(pending)
    except Exception:
        futil.log(f'{CMD_NAME}: Apply failed:\n{traceback.format_exc()}',
                  adsk.core.LogLevels.ErrorLogLevel)
        trace = problem_report.without_folders(traceback.format_exc())
        reason = trace.strip().splitlines()[-1]
        result = _apply_failure(f'Fusion could not apply the changes: {reason}')

    if result['errors']:
        # As an error, so it reaches Fusion's log file whatever the cause was.
        futil.log(f'{CMD_NAME}: Not applied: {result["errors"]}',
                  adsk.core.LogLevels.ErrorLogLevel)
        design = adsk.fusion.Design.cast(app.activeProduct)
        units = parameter_bridge.get_document_unit(design) if design else 'unknown'
        result['report'] = problem_report.build_context(pending, units, trace)
    futil.log(f'{CMD_NAME}: Apply result: {result}')

    # Sent before the refresh so the errors survive even if the refresh fails.
    palette = ui.palettes.itemById(PALETTE_ID)
    if palette:
        palette.sendInfoToHTML('APPLY_RESULT', json.dumps(result))
    _on_refresh_request()
    return not result['errors']


def _apply_pending(pending: dict) -> dict:
    """Import the template if there is no fretboard yet, then apply the parameters."""
    global _owner_document

    param_values = pending.get('updates', {}) or {}
    creates = pending.get('creates', []) or []

    design = adsk.fusion.Design.cast(app.activeProduct)
    if not design:
        return _apply_failure('No Fusion design is active.')

    # Asks whether there is a fretboard, not whether there are any parameters:
    # a design with parameters of its own still needs the template. It opens in
    # a new document, so the design it was started from is left as it is.
    if not parameter_bridge.is_fretboard(design):
        doc_unit = parameter_bridge.get_document_unit(design)
        template_file = 'fretboard_metric.f3d' if parameter_bridge.is_metric_length_unit(doc_unit) else 'fretboard_imperial.f3d'
        template_path = os.path.join(TEMPLATES_DIR, template_file)

        if not os.path.isfile(template_path):
            return _apply_failure(f'Template file not found: {template_file}')

        # No step count: until it is open, there is no telling if any value differs.
        work_status.announce('Opening the fretboard template')
        original_doc = design.parentDocument

        import_manager = app.importManager
        import_options = import_manager.createFusionArchiveImportOptions(template_path)
        # Unset while the new document opens. Its activation would otherwise
        # hide the palette, as if the user had switched to another document.
        previous_owner = _owner_document
        _owner_document = None
        try:
            template_doc = import_manager.importToNewDocument(import_options)
            template_doc.activate()
        except Exception:
            _owner_document = previous_owner
            raise
        _owner_document = template_doc
        futil.log(f'{CMD_NAME}: Opened template in new document')

        if original_doc and original_doc != template_doc:
            try:
                orig_design = adsk.fusion.Design.cast(original_doc.products.itemByProductType('DesignProductType'))
                is_virgin = (
                    orig_design is not None
                    and orig_design.userParameters.count == 0
                    and orig_design.timeline.count == 0
                    and orig_design.rootComponent.bRepBodies.count == 0
                    and orig_design.rootComponent.sketches.count == 0
                    and orig_design.rootComponent.occurrences.count == 0
                )
                if is_virgin:
                    original_doc.close(False)
                    futil.log(f'{CMD_NAME}: Closed empty original document')
                else:
                    futil.log(f'{CMD_NAME}: Original document is not empty, leaving open')
            except Exception as e:
                futil.log(f'{CMD_NAME}: Could not close original document: {e}')

        design = adsk.fusion.Design.cast(app.activeProduct)
        if not design:
            return _apply_failure('The fretboard template opened, but Fusion did not make it active.')
        parameter_bridge.link_nut_length(design)

    # Also marks fretboards that predate the fingerprint, so the palette
    # recognizes them from here on.
    parameter_bridge.set_fingerprint(design)

    mode = pending.get('radiusMode')
    if mode:
        # What the palette sent wins: it can hold radii typed after the switch.
        param_values = {**parameter_bridge.radius_mode_expressions(design, mode), **param_values}

    result = parameter_bridge.apply_parameters(design, param_values, creates=creates)
    # After the parameters: turning Heel Curve off remembers the radius to go back to.
    result['errors'] += _apply_options(design, pending.get('options') or [])
    if pending.get('stringType'):
        string_type.save(design, pending['stringType'])
    return result


def _apply_options(design, options: list) -> list:
    """Make the choices picked in the Options panel before importing, and return the errors."""
    errors = []
    for option in options:
        action = option.get('action', '')
        data = option.get('data') or {}
        if action == 'APPLY_TIMELINE_CHANGES':
            failed = _set_timeline_items(design, data.get('changes', []))
            errors += [f'Could not turn {name} on or off' for name in failed]
        elif action in _OPTION_HANDLERS:
            handler, label = _OPTION_HANDLERS[action]
            work_status.announce('Rebuilding the fretboard', f'Setting {label}')
            result = handler(design, data)
            if not result['success']:
                errors.append(f'Could not set {label}: {result["message"]}')
        else:
            errors.append(f'Unknown option: {action}')
    return errors


# ═══════════════════════════════════════════════════════════════════
# Parameter CRUD handlers
# ═══════════════════════════════════════════════════════════════════

def _on_set_param_category(data_json):
    """Update the group assignment for a user parameter."""
    try:
        data = json.loads(data_json)
    except Exception as e:
        futil.log(f'{CMD_NAME}: Bad SET_PARAM_CATEGORY data: {e}',
                  adsk.core.LogLevels.ErrorLogLevel)
        return

    design = adsk.fusion.Design.cast(app.activeProduct)
    if not design:
        return

    result = parameter_bridge.set_param_group(design, data.get('name', ''), data.get('groupId', ''))
    futil.log(f'{CMD_NAME}: SET_PARAM_CATEGORY {data.get("name", "")!r} -> {data.get("groupId", "")!r}: {result}')
    _on_refresh_request()


def _on_edit_param(data_json):
    """Rename a user parameter, update its description, and/or change its group."""
    try:
        data = json.loads(data_json)
    except Exception as e:
        futil.log(f'{CMD_NAME}: Bad EDIT_PARAM data: {e}',
                  adsk.core.LogLevels.ErrorLogLevel)
        return

    design = adsk.fusion.Design.cast(app.activeProduct)
    if not design:
        return

    old_name = data.get('oldName', '')
    new_name = data.get('newName', old_name)
    result = parameter_bridge.edit_param(design, old_name, new_name,
                                          data.get('description', ''), data.get('groupId', ''))
    futil.log(f'{CMD_NAME}: EDIT_PARAM {old_name!r} -> {new_name!r}: {result}')
    _on_refresh_request()


def _on_delete_param(data_json):
    """Delete a user parameter from the design."""
    try:
        data = json.loads(data_json)
    except Exception as e:
        futil.log(f'{CMD_NAME}: Bad DELETE_PARAM data: {e}',
                  adsk.core.LogLevels.ErrorLogLevel)
        return

    design = adsk.fusion.Design.cast(app.activeProduct)
    if not design:
        return

    param_name = data.get('name', '')
    result = parameter_bridge.delete_param(design, param_name)
    futil.log(f'{CMD_NAME}: DELETE_PARAM {param_name!r}: {result}')
    _on_refresh_request()


# ═══════════════════════════════════════════════════════════════════
# Timeline management (deferred — unique logic, not factory-generated)
# ═══════════════════════════════════════════════════════════════════

def _on_get_group_states():
    """Send curated group suppression states to the UI."""
    design = adsk.fusion.Design.cast(app.activeProduct)
    if not design:
        return

    payload = parameter_bridge.build_options_payload(design)
    palette = ui.palettes.itemById(PALETTE_ID)
    if palette:
        palette.sendInfoToHTML('PUSH_GROUP_STATES', json.dumps(payload))
    futil.log(f'{CMD_NAME}: Sent {len(payload["groups"])} group state(s) '
              f'and {len(payload["options"])} option state(s)')


def _queue_timeline_op(action: str, data_json: str):
    """Queue a timeline operation to run on the Fusion main thread."""
    global _pending_timeline_op
    try:
        data = json.loads(data_json)
    except Exception as e:
        futil.log(f'{CMD_NAME}: Bad {action} data: {e}',
                  adsk.core.LogLevels.ErrorLogLevel)
        return

    futil.log(f'{CMD_NAME}: Queueing {action} with {len(data.get("changes", []))} change(s)')
    _pending_timeline_op = {'action': action, 'data': data}
    app.fireCustomEvent(_TIMELINE_EVENT_ID)


def _deferred_timeline_handler(args: adsk.core.CustomEventArgs):
    """Runs on the Fusion main thread — performs batch timeline changes."""
    global _pending_timeline_op

    op = _pending_timeline_op
    _pending_timeline_op = None

    if op is not None and op['action'] == 'APPLY_TIMELINE_CHANGES':
        work_status.run(lambda: _apply_timeline_changes(op['data'].get('changes', [])))


def _apply_timeline_changes(changes: list) -> bool:
    """Suppress or restore timeline items, and report the result to the palette."""
    futil.log(f'{CMD_NAME}: Applying {len(changes)} timeline change(s)')

    design = adsk.fusion.Design.cast(app.activeProduct)
    if not design:
        futil.log(f'{CMD_NAME}: No active design',
                  adsk.core.LogLevels.ErrorLogLevel)
        return False

    failed = _set_timeline_items(design, changes)
    success_count = len(changes) - len(failed)
    result = {
        'success': len(failed) == 0,
        'message': f'Applied {success_count} change(s)' + (f' ({len(failed)} failed)' if failed else ''),
        'successCount': success_count,
        'failed': failed,
    }

    futil.log(f'{CMD_NAME}: Timeline result: {result["message"]}')

    palette = ui.palettes.itemById(PALETTE_ID)
    if palette:
        palette.sendInfoToHTML('TIMELINE_OPERATION_RESULT', json.dumps(result))

    return not failed


def _set_timeline_items(design, changes: list) -> list:
    """Suppress or restore timeline items, and return the names of any that failed."""
    failed = []

    for step, change in enumerate(changes, start=1):
        name = change.get('name', '')
        item_type = change.get('type', 'Feature')
        target_suppressed = change.get('suppressed', False)

        action_name = f"{'suppress' if target_suppressed else 'unsuppress'} {item_type.lower()} '{name}'"
        work_status.announce('Rebuilding the fretboard',
                             f"Turning {'off' if target_suppressed else 'on'} {name}",
                             step, len(changes))
        try:
            if item_type == 'Group':
                if target_suppressed:
                    result = parameter_bridge.suppress_group_with_contents(design, name)
                else:
                    result = parameter_bridge.unsuppress_group_with_contents(design, name)
            else:
                if target_suppressed:
                    result = parameter_bridge.suppress_timeline_item(design, name)
                else:
                    result = parameter_bridge.unsuppress_timeline_item(design, name)

            if result.get('success'):
                futil.log(f'{CMD_NAME}: {action_name} OK')
            else:
                futil.log(f'{CMD_NAME}: {action_name} FAILED: {result.get("message", "?")}',
                          adsk.core.LogLevels.ErrorLogLevel)
                failed.append(name)
        except Exception as e:
            futil.log(f'{CMD_NAME}: {action_name} error: {e}',
                      adsk.core.LogLevels.ErrorLogLevel)
            failed.append(name)

    return failed


# ═══════════════════════════════════════════════════════════════════
# Document Lifecycle
# ═══════════════════════════════════════════════════════════════════

def on_document_activated(args: adsk.core.DocumentEventArgs):
    """Hide the palette when its document is left, and show it again on return."""
    global _hidden_by_switch

    # Runs once this has shown or hidden the palette
    _queue_layout()

    palette = ui.palettes.itemById(PALETTE_ID)
    if not palette or not _owner_document:
        return

    if args.document != _owner_document:
        # Already hidden means the user closed it, or that this is a second
        # switch in a row. Neither changes whether it should come back.
        if palette.isVisible:
            palette.isVisible = False
            _hidden_by_switch = True
            futil.log(f'{CMD_NAME}: Hiding palette (switched to different document)')
    elif _hidden_by_switch:
        _hidden_by_switch = False
        palette.isVisible = True
        # The values are not sent again: that would discard anything typed but
        # not applied before the switch.
        _push_theme(palette)
        futil.log(f'{CMD_NAME}: Showing palette (returned to its document)')


