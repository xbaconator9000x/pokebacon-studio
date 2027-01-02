# Work packet 1 — General blackout money and economy rules

**Suggested owner: Claude (implementation).** Separate draft branch `draft/task-first-economy-rules`, based on current PokéBacon Studio main after inspecting recent changes. Do not work in or merge the live map/warp, map states, or bag migration drafts. Do not publish/release.

## Outcome
A novice opens Game Maker / Game rules, chooses the economy or trainer-prize section, and can adjust how much money is lost when blacking out. The same normal UI should select a compatible native writer automatically. The underlying source may be attached once, but users shouldn't have to open Engine & source, type source IDs, edit C, or paste scripts. Preserve the original native formula as one option. Keep ordinary trainer reward amounts in the Trainer Workshop, rather than duplicating trainer teams here. If another economy rule is already supported, show it consistently; don't invent unrelated patches.

## Starting points
- `dist/game-rules.js`, `dist/game-ui.js`, `dist/blackout-control.js`, `dist/native-blackout-money.js`, `dist/source-gameplay-options.js`, `dist/source-ui.js`.
- [Existing manual chapter](https://github.com/xbaconator9000x/pokebacon-studio/blob/main/docs/manual/README.md#blackout-money) and [workflow audit](https://github.com/xbaconator9000x/pokebacon-studio/blob/draft/task-first-workflow-audit/docs/manual/WORKFLOW-AUDIT.md).

## Acceptance
1. Existing native and portable rules must remain supported. Match source/ROM profile internally; clearly distinguish preview-only or unsupported targets. No hidden raw source instructions for routine editing.
2. At a 412px wide mobile viewport, enter normal Game Maker/Game rules, see understandable default and preview examples, select a supported custom rule, save, undo/redo, close/reopen and verify exact state. Invalid inputs fail with a helpful explanation. Normal untouched export is unchanged.
3. Export from a reviewed source adapter and test native gameplay with diagnostic losses at two levels/amounts, including zero penalty, if you have authorized/local source and a compiler. Do not fetch ROM/music or private source from external/unapproved sources. If actual engine test is unavailable, report it explicitly, not as passed.
4. Update only the relevant guide chapter and test/docs. Use Wade's public Yellow example if actual source/visuals are available; otherwise do not make up screenshots and leave native visual verification to Dot. Version captions on actual app images. Use Australian English and simple step-by-step language.
5. Push a draft PR containing exact changes and commands/tests, branch/head and known limitations. Do not bump version, merge, deploy, change signing or touch unrelated drafts.
