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
