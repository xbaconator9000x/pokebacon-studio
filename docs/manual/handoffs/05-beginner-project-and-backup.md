# Work packet 5 — Beginner project creation, reopening and backups

Draft branch: `draft/task-first-project-entry-backups`. Inspect the current main first. Separate from the asset-transform packet and all Map Maker, native events, economy, bag, trainer/NPC artwork, Title Workshop and progression work. Do not change their editor internals. Do not merge, deploy, bump versions or overwrite another draft.

## User goal

A beginner should understand immediately that there are different working contexts: a portable project (no ROM needed), a loaded ROM, and an attached source project. The existing Project menu and new/open project flow should point to the next meaningful task, explain which features need ROM/source only where relevant, and make backing up/reopening work obvious without adding clutter. Use the current project/storage APIs and ordinary workflows rather than another specialist wizard.

## Acceptance

- Reproduce the blank-project, reopen, export/import backup, ROM attach and source attach flows in the current app before changing them. Fix any demonstrated confusion or broken recovery; preserve existing project format, autosave, IDs, asset groups and map data. Avoid conflating a loaded ROM with a source project or suggesting that a portable project exports a playable ROM.
- Compact, persistent working-context indication or clear status in the existing Project menu/header where appropriate: Portable / ROM loaded / Source attached. Distinguish combined ROM+source state and missing/reopen-required source. Show plain, actionable next steps and feature prerequisites rather than technical file names. Do not disable portable features that work without a ROM.
- Make Save/backup, open existing project, restore/import, and current project name easily discoverable on Android-width screens. Preserve original project when restoring a backup; avoid accidental overwrite and communicate whether source/ROM attachment must be reselected. Use existing reversible history/storage APIs; any destructive replacement must be explicit.
- Keep mobile map canvas unobstructed, respect current light/dark mode and native launcher. No intrusive modal on every boot; no giant new menu. Existing users retain saved preferences.
- Actual 412px browser QA: start blank, draw/edit a small map and sprite, create backup, close/reopen, restore backup into separate project, verify art/data unchanged, test missing source/ROM state and supported attachment paths when authorised files are available. Test keyboard and touch controls, error handling and backup format compatibility. Use an owned/authorised local ROM/source if available, or clearly label synthetic fixtures; no protected music fetch.
- Update only the relevant project-start/reopen/backup guide, with actual version-labelled screenshots and beginner-facing instructions. Provide exact PR head, changed files, actual test evidence, and unverified limits. No publication. 
