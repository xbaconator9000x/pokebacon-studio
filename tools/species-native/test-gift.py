#!/usr/bin/env python3
"""Install a test-only gift on Brendan's house sign in a disposable checkout.
Never used by the portable package compiler or a production game export.
"""
from pathlib import Path
import argparse
parser=argparse.ArgumentParser();parser.add_argument('checkout',type=Path);args=parser.parse_args()
p=args.checkout/'data/maps/LittlerootTown/scripts.inc'
s=p.read_text()
anchor='LittlerootTown_EventScript_BrendansHouseSign::\n'
assert s.count(anchor)==1 and 'PokeBaconTestGift' not in s
s=s.replace(anchor,anchor+'''\tgoto PokeBaconTestGift
''')
s+='''

PokeBaconTestGift::
\tlockall
\tgivemon SPECIES_PB_FIXTURE_PBSEED, 5
\tsetflag FLAG_SYS_POKEMON_GET
\tsetflag FLAG_SYS_POKEDEX_GET
\tgiveitem ITEM_RARE_CANDY, 1
\treleaseall
\tend
'''
p.write_text(s)
