# Source project recovery and original backup

R112 hardening, exact parent d1c00e37dea6dabfc8024d145a91da886e2a6ada.

Problem reproduced by inspecting the production source attach path: importing a different source ZIP silently replaced all queued source settings. Cold IndexedDB restore read its stored entries without checking their content identity. The normal edited source ZIP includes changed bytes and Studio metadata; it cannot reproduce the original attachment identity used by a separately saved editable project.

Changes:
- Confirm an intentional different-archive import before changing the project. Cancellation keeps all queued features, map and encounter edits and source bindings; the original stored archive is kept. Reattaching byte-identical source retains the existing settings without prompting.
- Scope asynchronous import/approval/write to the active project and exact saved settings. Refuse stale file selection, project switches, and concurrent edits; a failed write cannot replace the project.
- Verify cold stored record path set, entry count, SHA-256 source digest and detected engine before exposing editors. A missing/corrupt archive leaves project settings intact and prompts reattachment.
- Review & build provides **Back up original source ZIP** separately from **Export source project ZIP**. The original backup contains exactly the attached source bytes (no queued changes or injected editor/report files). Larger backups compress incrementally and refuse output beyond the supported ZIP size. Keep editable project JSON and original source ZIP together; edited export is a new archive.
- Existing deliberate edited-source reimport test flows explicitly authorize source replacement.

Evidence: seven new focused cases passed. Exact public source component hashes are in tests/source-attachment-recovery.test.js. FireRed PalletTown plus new-game wallet, Emerald LittlerootTown plus new-game wallet, and reviewed Emerald Expansion 1.17.2 Route101 plus native physical/special split each combined a feature, one collision cell, a map flag and an existing NPC position; undo/redo, source ZIP export, expected three changed paths, exact unchanged original paths, original-source backup/old-format project restore, repeated export byte equivalence, cancellation and intentional edited-source reimport verified. Tests use scoped one-map group envelopes with exact source component bytes, not complete upstream projects. Recovery tests exercise actual source workshop cold-load entry point with in-memory storage; no actual Chromium/device/native build or gameplay evidence. Encounter-specific combined acceptance was not attempted after the exact pinned Expansion constants/wild_encounter.h retrieval failed (404); do not substitute or loosen existing guard.

## R156: recover a damaged stored manifest

The large-source archive storage could reject a correct original ZIP forever if
its previously saved chunk manifest was malformed. The correct archive is
already identified by a recomputed content digest before storage. Reattach now
atomically publishes its fresh chunks and manifest; a damaged old count is never
used as a deletion instruction. Any unreferenced damaged tail records are
ignored. Valid previous manifests retain the existing stale-tail cleanup.
Failure during the replacement still aborts the transaction.

The new regression reproduced the previous refusal, then passed with the fix.
Eight focused tests pass (three optional exact upstream component tests skipped).
A real 412×915 Chromium session used a disposable synthetic source ZIP, queued
a setting in the actual UI, damaged only that test project's IndexedDB manifest,
cold reopened and verified the recovery message and retained edits. A different
ZIP was declined, the exact original ZIP reattached without a prompt, and a
second cold reopen retained the change. Original backup bytes matched every
original entry; edited export changed only the intended config and added normal
Studio metadata. The new browser regression runs in hosted QA. This is storage,
not a native-gameplay or physical-device test.

## R158: compact, reimportable source downloads

A current 37,191-file campaign source previously exported as a 181.7 MB
stored ZIP despite the attached archive being 74.1 MB. This also caused
a browser download to be cancelled when temporary disk space was constrained.
Large source exports and original backups now use the same compact
incremental ZIP writer: retain stored entries where raw deflate is unavailable
or would increase size; yield by elapsed work time and file batch instead of
two timers per tiny source file. Small archives keep the existing stored writer.
The ROM archive path retains its existing raw-deflate behavior.

Both source ZIP routes respect the importer limits (40,000 files including
Studio metadata, 32 MiB per file, 256 MiB unpacked and archive size).
The editor checks that the exact source/project scope is still current after
reading the build helper and after packing before initiating the download.
The status reports the prepared ZIP size, and does not assert the browser
successfully finished saving it.

Synthetic focused tests covered standard mixed stored/deflate ZIP entries,
fallback on unavailable raw deflate, exact entry round trip, file/size/path
limits and the unchanged ROM archive mode. The actual mobile recovery scenario
now also uses a many-file source, checks size reduction and preserves all
unmodified entries; a synthetic edit during helper fetch refuses the stale
export without starting a download. Actual current campaign acceptance used
the authorised private source, not an external ROM or source fetch.

The actual 412×915 Chromium export of the current R157 campaign produced
74,249,885 bytes versus 181,692,936 bytes with the same files stored, a 59.1%
reduction. An independent ZIP reader decompressed and compared every one of
37,191 original entries byte-for-byte. The only three additional entries were
Studio's standard project JSON, report and reviewed helper. That export had
SHA256 `db18f276edd47676443436c9af0437ea6f8346810e1dc296d769ecbbe52171b9`.
No gameplay, source code or physical device changes are implied.
