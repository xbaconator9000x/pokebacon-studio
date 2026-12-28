# App appearance and undo history

A tester requested a white editor theme and thought the number adjacent
to Export was an export limit. It was actually the number of reversible
edits in this session. Project saving and export use the actual current
project, not that history, and edits beyond the old 35-entry history cap
have always remained in the project.

Appearance is now in Workspaces → Appearance and Projects → App →
Appearance:

* Device default follows a live light/dark device preference.
* Light uses a white/neutral high-contrast editor palette.
* Dark retains the existing dark design.

The choice is local to the device/browser, not part of a project export.
It applies immediately and also changes the Android system-bar chrome
through the existing local bridge. On Android the bridge reads the
configuration's night mode rather than assuming WebView reports the same
preference as the device; uiMode changes refresh without restarting the
editor. The iOS wrapper's own back/status chrome follows the resolved
theme through its local bridge. No network access permission, account
or creative asset change is made. Game art, palettes, ROM graphics
and custom game interface designs are independent of app appearance.

Undo history now allows up to 100 entries while retaining its existing
12 MB retained-history budget (one large newest operation remains
reversible as before). The Export-adjacent badge has an undo-arrow and
accessible description stating that it is not an export limit.
Large operations may still evict history before reaching 100; the
actual project remains intact. This does not persist undo history across
a cold restart.

## Verification

Focused unit tests exercise system preference changes, explicit persistence,
Android preference precedence, unavailable storage, WCAG AA contrast of
the main light palette, offline script inclusion, and 125 real map edits
with 100 undo entries while the project retains all 125. The hosted
actual mobile browser test covers light/dark/system, orientation, cold
reload, project isolation, more than 35 reversible edits, undo/redo and
actual JSON download. Hosted results are pending on the draft. Android
source build checks are required; iOS wrapper source is changed but no
physical iOS or Android device test is claimed.
