# Decomp source mode

Goal: open a pret-style decomp project (pokeemerald, pokeemerald-expansion, pokefirered, Heart & Soul) and edit it from its own files, alongside the existing binary ROM path. Binary stays the route for finished or closed builds. Source mode removes layout guessing, because the project says where everything is.

Related issues: #18 (adapters), #15 (feature delivery).

## Stage record

| Stage | Status |
| --- | --- |
| Import | Reader takes the same path-to-bytes map `source-archive.js` already produces. Not yet wired to the Source workshop screen. |
| Inspect | `dist/decomp-project.js`: engine detection, map groups and `map.json`, layouts, layout block data, species names and ids. Checked against the public Heart & Soul checkout (commit 751823a): 954 maps, 878 layouts, 461 species, 0 missing map files. |
| Edit | Layout block write-back only, with the original left untouched. |
| Save / reopen / export | Not done. |
| Execute (emulator) | Not done. Needs a build, see below. |
| Reimport / validate | Not done. |

Unit tests use a small synthetic project (`tests/decomp-project.test.js`). Unit success is not game execution. Parity status stays `not_verified`.

## Compile question (open)

Compiling a decomp on the device is not started. The plan is a go or no-go spike first: a WebAssembly build of the helper tools and an ARM GCC in a worker, measured for size, memory and time on a real phone. A build was done on a cloud workspace only (about four minutes, two cores, extra system package). Paid hosting stays at zero.

## Next

1. Wire the reader into the Source workshop (maps and species lists for a source project).
2. Species and map edits written back as source text and JSON.
3. Compile spike.
