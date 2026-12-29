# R130/R131 source archive import acceptance (draft)

These changes are not released. The actual Android-first web interface was exercised with Chromium at 412 × 915, served locally from release v4.79.3 (b616689876ba0ba3682eba4c54461125fdec0872). The deployed index matched the exact tag (SHA256 36887d34eef6248eb950af83ffa194eef1b8ad0af5ab3b50cc949eb19dd8081a). No user source was sent to a website or published.

## Input reconstruction and limits

Authorized private Heart & Soul 2.0.6 archive SHA256 cba56483774e11806a48d3dc0b3be6d2d884e5ed8fad526008737b51b3f63f73; size 77,865,377 bytes. For the already accepted combined campaign, use Sideloader R7 b10829179816a58026b9f2b150d632877741eae4 on a fresh disposable copy of that source:

    PYTHONPATH=tools python tools/pikayellow_profile.py /path/to/fresh/pokehns-expansion-Release-v2.0.6
    python tools/pikayellow_dex.py /path/to/fresh/pokehns-expansion-Release-v2.0.6

Package its exact root folder in a conventional ZIP; no compiled output, raw save, or new game edits. The observed compressed archive (80,092,648 bytes, SHA256 aa758cefae706bafb1aa875ebb62388a121269aa684cad5a521f2fdf567a0192) included 43,079 ZIP directory records, of which 5,893 were folder placeholders and 37,186 were files. Its file-only stored ZIP diagnostic had SHA256 4454a2af573f2cd3d63470fea6d0d037c0ce75e0f2eca9c3e40a9a3461bef9db. ZIP metadata/timestamps may change its container hash without changing files.

## Actual UI reproduction

1. Workspaces > New project > name the project > Create project.
2. Map editor dropdown > Engine & source > Import ZIP. Select the exact source ZIP (not a ROM and not the editor project JSON).
3. In released 4.79.3 the original archive failed with "Use a single-volume ZIP without ZIP64." EOCD was ordinary non-ZIP64. The limit wrongly counted directory placeholders.
4. In released 4.79.3 the identical file-only archive got past ZIP reading but failed at attachment persistence with "Library saving was interrupted. Please try again." Actual IndexedDB abort was UnknownError: "The serialized keys and/or value are too large (size=177737158 bytes, max=133169152 bytes)." Origin quota 10,796,827,864, usage 59,409,624: not a total storage quota issue.
5. With R130+R131 applied, repeat step 2 using the original conventional archive. Features showed "Source attached. Original files preserved." and 37,186 files. Tap Review & build: 0 source files will change. Reload browser and open Engine & source: the same source archive reopened from persistent device storage.
6. Review & build > Back up original source ZIP, then Review & build > Export source project ZIP. Both completed via actual UI. Compare every uncompressed file path and SHA256 against the imported normalized source root.

## Results and evidence

Original backup: 37,186 files, missing 0, changed 0, extra 0. Editable source export: 37,189 files, 0 missing and 0 changed. Exactly three extra files: studio/build-source-project.py, studio/editor-project.pokebacon.json, studio/source-report.json. The editor snapshot's source archive ID was source-9ee2dc46c270d07248fa87cfffba5edeeacbf8a8f16a2a56ef6fa75a061d16ba. No game design changes were queued. Screenshots were captured and visually inspected while the actual UI was running; persistent file upload was interrupted by environment loss, so screenshots are not attached to this source-only receipt. Repeat the above steps to recapture actual screenshots rather than creating mockups.

R130 focused tests: 16 passed. R131 combined focused tests: 23 passed, 3 environment-dependent skips, zero failures. Actual browser acceptance is above. The compiler was intentionally NOT invoked: the app recognized generic Emerald decomp and did not expose the necessary BUILD=pikayellow CURATED_DEX=1 selection; its ordinary external helper can default to H&S. The combined cartridge must not be represented as built within Studio until a reviewed target-selection and compiler path is verified.
