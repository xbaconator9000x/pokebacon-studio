# Device-local trainer portraits

In **Sprite workshop → Sprite library → Type**, choose **Trainer
portraits**. Search by portrait number or filter by game. A result
copies only the verified portrait into an editable project group. The
NPC appearance picker still shows art that can represent a field
character, not trainer battle portraits.

The library uses the existing native trainer profile and decoder; there
is no unverified trainer offset fallback. An old game entry still shows
its art offline. Adding the same ROM once upgrades that entry in place
without discarding its existing art. New and refreshed entries store
decoded palette-indexed frames only. No donor artwork, ROM, or save
is bundled with this change.

Acceptance: run `node scripts/test-release-mobile-browser.mjs` with the
QA browser runtime. The fixture constructs a verified trainer picture
and palette table so the actual import code is exercised. The browser
test checks an older pack refresh, two games with different coverage,
offline browsing after reload, page/search filtering, and a 64×64
editable portrait without an overworld view. The generated manual and
tutorial cover the same UI.

Scope: synthetic ROM and browser acceptance only; no claim of native
trainer binding, gameplay, all-ROM coverage or an updated signed APK.


## Library navigation and names

Sort results naturally (Trainer 2 before Trainer 10), then paginate.
Search can combine a game name with an exact sprite number, such as
`Johto #147`. The device-local **Manage selected game** controls rename
a single import without altering its lookup key or its sprite data.
Two imports with the same filename or library name receive distinct labels.

Acceptance includes blank-name rejection, same-name disambiguation, local
rename while offline, reload, exact game-and-number search and correct copy.
No new native ROM writes, cross-game installation or signed release.
