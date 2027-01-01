# PokéBacon Studio launcher art draft

This source retains the in-review approved fully coloured Poké Ball and pencil vector design. The source SVGs are the original reviewed design and separated foreground; no external art is included.

Run `python scripts/render-launcher-icons.py` using Inkscape and Pillow to regenerate:

- Android legacy launcher and round PNGs at the five standard densities.
- Native Android adaptive launcher resources (background and foreground, with foreground artwork uniformly scaled to the 66dp safe circle of the 108dp layer).
- Web 192/512px regular icons, a separate opaque maskable 512px icon, 32px favicon and 180px Apple touch icon.

No release version, package ID, app logic or signing identity is changed. Physical launcher placement is not yet tested.
