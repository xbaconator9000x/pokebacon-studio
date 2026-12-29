# Upgrade Project FRLG native source artwork

The converted-source map grid previously selected the Emerald-default 512
metatiles/tiles and six primary palette slots for converted FireRed projects.
It could not open a valid native FRLG tileset because the FRLG bank starts at
640 and uses seven primary palettes. The existing mixed-layout adapter was for
Heart & Soul's opposite selector convention.

Reviewed source-code metadata:

- [Expansion c9a7ce3 fieldmap constants](https://github.com/rh-hideout/pokeemerald-expansion/blob/c9a7ce3/include/fieldmap.h)
- [Expansion c9a7ce3 layout structure](https://github.com/rh-hideout/pokeemerald-expansion/blob/c9a7ce3/include/global.fieldmap.h)
- [Expansion c9a7ce3 runtime selectors](https://github.com/rh-hideout/pokeemerald-expansion/blob/c9a7ce3/src/fieldmap.c)
- [Expansion c9a7ce3 layout compiler](https://github.com/rh-hideout/pokeemerald-expansion/blob/c9a7ce3/tools/mapjson/mapjson.cpp)
- [Upgrade Project e52a21d source tileset exporter](https://github.com/xbaconator9000x/Pokemon-Upgrade-Project/blob/e52a21d65916afe949b3ac5ad99af53c4b910951/upc/export_tilesets.py)

The pinned engine's MapLayout::isFrlg selects `NUM_*_IN_PRIMARY_FRLG`
when true, default capacity otherwise; its mapjson generator writes that byte
from the explicit layout_version. Native source map selection and artwork
preview now independently verify the corresponding 640/512 metatile and
graphics splits, 7/6 palette split and correct source-bank attribute widths.
No title or folder-name inference; missing or conflicting selectors, unknown
layout versions, incompatible bank geometry, missing/ambiguous source assets,
and invalid metatile IDs remain fail-closed. Existing Heart & Soul and stock
source-bank behavior remains covered by regression tests.

This supports the static source artwork and assigned map blocks, including
eyedropper/paint and native collision/elevation preservation. It does not
claim full converted FRLG metatile-attribute, palette-bank or layer-clone
authoring: these still explicitly refuse until their native write ABI is
reviewed. No source bank reconstruction, map migration or ROM build is
performed by the preview.

Automated evidence: `node --test tests/source-assigned-metatiles.test.js` uses
generated indexed 4bpp art, native map words and exact selector shapes, including
negative cases. To additionally verify the unmodified pinned code itself, put
only the four reviewed metadata files above in a directory with their source
relative paths and set `PB_UPC_PINNED_ROOT`. The optional test checks each
Git blob SHA and exercises the actual runtime/compiler metadata with generated
art. No copyrighted game asset data is in the fixtures. The user's reported
30,457-file archive was not available, so its actual Android rendering and
native build remain unverified.
