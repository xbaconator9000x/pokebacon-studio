#!/usr/bin/env python3
"""Replace the gift-only harness with a disposable encounter test.
Run on the already-built gift fixture, never on a user project.
"""
from pathlib import Path
import argparse
p=argparse.ArgumentParser();p.add_argument('checkout',type=Path);args=p.parse_args()
f=args.checkout/'data/maps/LittlerootTown/scripts.inc'
s=f.read_text()
assert s.count('PokeBaconTestGift::')==1 and 'PokeBaconTestEncounter' not in s
s=s.replace('\tgoto PokeBaconTestGift','\tgoto PokeBaconTestEncounter',1)
s+='''

PokeBaconTestEncounter::
\tlockall
\tspecial EnableNationalPokedex
\tgiveitem ITEM_POKE_BALL, 5
\tsetwildbattle SPECIES_PB_FIXTURE_PBSEED, 2
\tdowildbattle
\treleaseall
\tend
'''
f.write_text(s)
