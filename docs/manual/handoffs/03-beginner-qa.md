# Work packet 3 — Beginner manual walkthrough audit

**Suggested owner: Grok (read-only reviewer).** No implementation, release or edits to live main. Start from [the live PokéBacon 4.91.0 web app](https://xbaconator9000x.github.io/pokebacon-studio/) and [manual](https://xbaconator9000x.github.io/pokebacon-studio/manual.html). The [chapter audit](https://github.com/xbaconator9000x/pokebacon-studio/blob/draft/task-first-workflow-audit/docs/manual/WORKFLOW-AUDIT.md) captures the first review; don't redo the same title-only exercise. Current independent repairs cover native map painting/warps/map state gates and bag capacity; mark those as being repaired, not as brand-new task requests.

## Outcome
Try the beginner tasks as if you have never ROM hacked: create/save/reopen a project, normal asset selection and recolour, sprite tools, event marker editing, a trainer, an item, dialogue, a map link and test/export where possible. Then inspect chapters outside the map work (Sprite/NPC Workshop, Game Data, title opening, playtesting/export). Record any unnecessary source detour, inaccessible button, mismatched label, missing preset or step that cannot be done. Test at mobile width, not just desktop. Existing release may have known issues; report live version accurately. No actual ROM source necessary for portable tests. Do not fetch third-party music, ROMs, or private data; use user-owned materials only if supplied.

## Deliverable
One small Markdown checklist with columns: chapter, exact observed UI path, what actually happened, blocker or improvement, severity (P0 unable to complete / P1 confusing / P2 polish), suggested existing tool to extend (general reusable feature, not a one-off Yellow control), screenshot/caption where useful. Explicitly distinguish exercised UI, manual reading only, source round-trip and native gameplay; don't claim a native pass without actual execution. Give 5 most important new gaps not already in the audit.

No code changes, no release, no mass restructuring. Return the report to Wade or commit only a report on a separate draft branch; Dot will reconcile.
