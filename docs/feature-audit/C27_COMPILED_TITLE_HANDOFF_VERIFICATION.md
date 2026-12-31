# Yellow C27 compiled static title background verification

This adapter is intentionally restricted to the exact two C27 Flash-fixed compiled originals. It changes the static background, including any title words and logos that are already drawn into that layer. It does not add animated editing, replace the portrait, or alter music, sounds, native timings or executable code.

The existing native handoff keeps the final opening background tiles in VRAM. The reviewed last storyboard asset and title background have identical graphics. The final storyboard uses this background on its final 27 frames. Both tile copies, three linked tilemap copies and two palette copies must be changed together. The exact linked addresses, original SHA-256, CRC32, pointer literals and byte equality are checked before planning. Both backgrounds retain the 161-tile raw 8bpp limit, 254 visible non-white colours, white backdrop, and reserved palette entry 241.

Private native evidence using synthetic artwork (no commercial ROM, artwork or audio included):

- Original BPYE Flash-fixed SHA-256 `a67786126bb477190b1fe6334f2af04f8bfe04b8a1dfc0dc0b2237ae9e796a74`, CRC32 `625c1285`.
- Original BPEE Flash-fixed SHA-256 `73c6ffde2e7cf043a241234b8a03a26416118ce2bb71af3d477792c14fb39a64`, CRC32 `b3f8c210`. This exact variant differs in the header game code and header checksum only.
- The synthetic two-colour test changes 14,907 bytes within the seven reviewed ranges; no allocation, pointer or executable writes. Canonical output SHA-256 `a16e5a63bfb8fdfa378238bd1802bb53d3829687c4730ef45b0b0e30aea5850a`; BPEE output SHA-256 `5638027d5d8fab10559c3d1792cf171f842718926d7b943a4b9a2608bbbfa55f`.
- Actual 2,400-frame native natural boot: original and edited LCD are byte-identical for frames 1–1994. The edited final storyboard background first appears at frame 1995. All sampled display-register states are identical. Native handoff is frame 2075; edited LCD is byte-identical across frames 2071–2078. No introduced flash or display discontinuity.
- Actual 900-frame early Start skip: same display-register sequence; edited background appears at frame 662, after the normal forced-blank step. Both edited game-code variants' 2,400 natural native LCD frame hashes and display-register states are identical.
- Exact private production title planner, guarded staged project JSON round trip and RomOutput produce the same native-tested output for both original variants. The editor rejects wrong original, changed linked copies, alpha/palette/tile capacity and invalid duplicate range edits.
- The production export admission now recognises validated staged native bytes without needing a map binding. Empty and stale projects are still refused, and existing native writer ownership protections remain active. Synthetic production-build regression verifies this path.

The native previews are static-layer previews, not final artwork proposals. Existing user-provided game assets are not bundled by the adapter. General custom engine layouts, opening animation replacement, sound/timeline edits and other compiled title effects remain outside this verified scope.
