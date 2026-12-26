# HMA reviewed text-as-hex and range replacement (development checkpoint)

26 December 2026, source-only draft from main `d5a9a5c2ed13e7f6ae4516ead7001709c2256066` (4.76.0). HMA-HEX-01, HMA-HEX-02 and HMA-TXT-01 now have additional partial source evidence. No full parity row is promoted, and this is not a new build or release.

## Workflow

ROM hex & tables → Hex. Read a selected 1–4,096-byte range into the editable hex box, preserving staged versus original bytes. Encode printable ASCII, GBA text without a terminator, or GBA text with its native terminator. Send those bytes to the hex editor or bounded search without editing automatically.

Review exact range replacement opens an exclusive source range and a selectable hex/ASCII/GBA encoding. It previews all exact nonoverlapping equal-length matches before staging any write. One confirmation stages the batch; original bytes, existing unrelated edits and HMA metadata are retained. Restore original bytes to unstage the matching edits.

The operation intentionally does not perform ownership inference or automatic longer-text repointing. Maximum 256 KiB reviewed source span, 1–256 bytes per search/replacement, at most 256 matches and 4,096 reviewed bytes per batch. Existing 65,536 total edited-byte limit and export ownership checks remain. Stale or wrong-source reviews, invalid encodings, overlaps, unequal lengths, bounds and oversized actions fail closed.

## Evidence and limitations

- Actual existing GBA script encoder, native hex workspace and RomOutput core exercised on deterministic synthetic source bytes in V8, 47 independent assertions. Tests include two encoded GBA strings replaced with exact normal-length native strings, unchanged original data, 5-byte fixture diff across 2 native write spans, serialized metadata reopen/reimport and detach/restore, search, stale review and ownership refusal. UI source syntax parsed; actual DOM interactions and full Node suite not yet run.
- `tests/hma-hex-reviewed-replace.test.js` is the reproducible Node regression fixture. The original deployed module hashes matched the exact baseline manifest; only two deployed fingerprints are changed. No new assets, ROMs, saves or signing changes.
- Cloud reattachment was read-only. Next: run Node test and complete source gate, then actual mobile-sized Chromium editing and a private supported stock ROM (normal source open, find native game text, verify original/staged range, preview, stage, undo/redo, cold project reopen, full export/reimport/native execution and exact unrelated bytes). A text search may not need runtime execution, but actual edited game text does. Keep supported equal-length behavior distinct from HMA's broader arbitrary text relocation and indexed script references.

## Mobile acceptance candidate

The previous exact draft passed both hosted workflows (1,131 tests passed, zero failed, 47 skipped; unsigned APK build only). Fixed review start to use the selected/edit address, not the top of the viewport, and added a real Chromium 412×915 flow to the existing `scripts/test-release-mobile-browser.mjs`. It uses a deterministic synthetic game fixture and the actual app modal, native encoding, bounded search, preview invalidation, history, IndexedDB cold reopen, download/export and reimport checks, preserving every unrelated byte. Hosted execution of this new test is pending. The synthetic fixture is not a licensed stock ROM and not an in-game playtest; parity status remains partial.
