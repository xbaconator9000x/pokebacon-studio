# Reviewed Emerald compiled encounter map names

Exact stock Emerald US 1.0 SHA256
a9dec84dfe7f62ab2220bafaef7479da0929d066ece16a6885f6226db19085af only.
The map labels previously appeared as generic Map 24.xx. Reviewed stock
pokeemerald map group metadata (public nonmusic data/maps/map_groups.json,
Git blob SHA1 8a90679c8ddb91ec82025dd5fed9703526abdbbb) confirms the local
Emerald Expansion map-group cross-check. The exact compiled original
reader resolves all 124 native encounter records to map keys.

- Cave of Origin: 24.37 entrance, 24.38 1F, 24.39–41 unused
  Ruby/Sapphire rooms, and 24.42 B1F (no encounters).
- Sky Pillar: 24.77/78 entrance/outside, 24.79/80/81/82 1F–4F,
  24.84 5F and 24.85 top. Only 1F, 3F and 5F have land records.
  24.83 is Shoal Cave, not Sky Pillar.
- Altering Cave: 24.106 has nine separate land records with the same
  native map key. Inspect each record and its species, levels and rate,
  but do not infer active event variants or permit modifying ambiguous
  records. The writer rejects all duplicate map-header edits (weighted,
  unweighted and deletion), including the exact FireRed duplicate.

Named map aliases and grouping are presentation only: map key/order,
ROM map editor identity, actual records and table pointers are unchanged.
The named cave methods without native tables are disabled and labelled
as such; no fabricated data is written. Search also accepts the raw key
and names with/without spaces. Ordinary routes and generated maps retain
their existing editing workflow.

Two name/search tests and four reviewed weight/writer tests passed with
both exact authorized originals; duplicate edit refusal preserves input
bytes. Actual 412×915 stock Emerald browser: Cave of Origin named
entrance raw species/levels verified, B1F absent, Sky Pillar named
search and enabled/absent methods, all nine Altering Cave records visible
read-only and no queued edits. Then ordinary Route 102 compact editor,
land/fishing percentages, invalid guard, rotation, cold reopen, actual ROM
export checks and independent resets passed. No native gameplay claims.
