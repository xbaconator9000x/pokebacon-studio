# Consolidated development candidate (not published)

This source candidate consolidates verified event JSON, portable species
source flow, nature/IV-EV options, Menu Studio, and generalized held-item
rule source editing. It retains the existing Android identity and version
4.75.6 and versionCode 166 for release validation; it is not an APK release and has not been
signed or deployed.

## Source provenance

- Live source baseline: commit `960b90ad` (tree `a4cdebf9d5814941f182f8956c01cb94ff804381`).
- Verified combined events + nature source tree:
  `0ce10814ba245762a0b8b59c6b087b576c3bdda7`.
- Independently verified Menu Studio tree:
  `3310b9562fd699208006e04672ff988cb0747c23`.
- Independently verified generalized held-rule tree:
  `6b4adf884e70bb48bcb598ffb3eb3792decc2623`.

Both feature patches reproduce their respective tree on the same pinned
combined events/nature baseline. The overlapping offline-cache list was
merged by preserving both module sets; the deployment hash manifest was
regenerated from the actual combined source, not copied from either patch.

## Feature limits and evidence

- [Menu Studio](MENU_STUDIO_DEV.md): six verified native editing families
  and ten-family portable layout metadata. Unsupported cross-engine
  layouts remain drafts. No private donor ROMs, saves or screenshots are
  bundled. In final combined source, actual phone-sized Chromium loaded the
  Emerald target, set separate Summary and Hoenn Dex colours, reviewed a
  local native reference screenshot, toggled overlay/reference, applied,
  undid/redid, rotated, cold reopened and exported a normal ROM byte-exact
  to the native mGBA tested output SHA-256
  `94d4a716a80118eac6f374fe66690c07a53ada420d6eef315ccef7dffeb1048a`.
- [General held-item rules](../GENERAL_HELD_RULES.md): final combined source
  real phone app imported a code-only reviewed source fixture, edited
  exact/line/all rules and ordered effects, rotated, reviewed, saved,
  cold reopened, exported generated source C and receipt, retained the
  external-only build guard, and refused unsupported draft export.
  Prior exact reviewed host-native game tests remain the gameplay proof;
  no claim of in-app compiled generalized rules or provisional Snag
  enablement. See [native evidence](../reviewed-general-held-rules.md).
- Existing event, nature, IV/EV, badge and portable-species source
  validation remains separate. Unfinished crafting/lure prototypes and
  their work-in-progress changes were not merged.

The source was accepted for the 4.75.6 release batch; the live deployment and signed APK must be verified separately. Independent physical device installation remains outstanding. Never distribute the private game or diagnostic save
fixtures.
