#!/usr/bin/env python3
"""Build reference-only names/numeric stats/short descriptions from exact reviewed upstream source.
Not a ROM extractor. Ambiguous/conditional values are omitted rather than guessed.
"""
import sys, re, json, subprocess, pathlib
root=pathlib.Path(sys.argv[1]); pin='79dd436920845ebc145577649de624f65298c209'
assert subprocess.check_output(['git','-C',str(root),'rev-parse','HEAD'],text=True).strip()==pin
subprocess.check_call(['git','-C',str(root),'diff','--quiet',pin,'--','src/data/pokemon/species_info','src/data/abilities.h','include/config/pokemon.h'])
assert re.search(r'^#define P_UPDATED_STATS\s+GEN_LATEST\b',(root/'include/config/pokemon.h').read_text(),re.M)
statkeys=['HP','Attack','Defense','Speed','SpAttack','SpDefense']
def literal(value):
 value=value.strip()
 if re.fullmatch(r'\d+',value):return int(value)
 m=re.fullmatch(r'\(?\s*P_UPDATED_STATS\s*>=\s*GEN_([1-9])\s*\)?\s*\?\s*(\d+)\s*:\s*(\d+)',value)
 return int(m[2]) if m else None
species={};ambiguous=set()
for file in sorted((root/'src/data/pokemon/species_info').glob('gen_*_families.h')):
 s=file.read_text();blocks=re.split(r'^\s*\[SPECIES_([A-Z0-9_]+)\]\s*=\s*\{',s,flags=re.M)
 for ident,block in zip(blocks[1::2],blocks[2::2]):
  block=re.split(r'^    \},',block,maxsplit=1,flags=re.M)[0]
  name=re.search(r'\.speciesName\s*=\s*_\("([^"\n]+)"\)',block);dex=re.search(r'\.natDexNum\s*=\s*NATIONAL_DEX_([A-Z0-9_]+)',block)
  if not name or not dex or dex[1]!=ident:continue # only canonical base, not aliases/forms
  stats=[]
  for k in statkeys:
   values=re.findall(r'\.base'+k+r'\s*=\s*([^,\n]+)',block);stats.append(literal(values[0]) if len(values)==1 else None)
  if any(n is None or n<1 or n>255 for n in stats):continue
  rec=[name[1],stats]
  if ident in species and species[ident]!=rec:ambiguous.add(ident)
  else:species[ident]=rec
for ident in ambiguous:species.pop(ident,None)
s=(root/'src/data/abilities.h').read_text();abilities=[]
for ident,block in zip(*(lambda a:(a[1::2],a[2::2]))(re.split(r'^\s*\[ABILITY_([A-Z0-9_]+)\]\s*=\s*\{',s,flags=re.M))):
 if ident=='NONE':continue
 block=re.split(r'^    \},',block,maxsplit=1,flags=re.M)[0]
 m=re.search(r'\.name\s*=\s*_\("([^"\n]+)"\)',block)
 if not m:continue
 desc=re.search(r'\.description\s*=\s*COMPOUND_STRING\(((?:\s*"(?:[^"\\]|\\.)*")+\s*)\)',block)
 if desc:
  try:d=' '.join(json.loads(x) for x in re.findall(r'"(?:[^"\\]|\\.)*"',desc[1])).replace('\n',' ').strip()
  except ValueError:d=''
 else:d=''
 abilities.append([m[1],d])
output=pathlib.Path('dist/pokemon-reference-data.js')
output.write_text('// Generated reference-only data from rh-hideout/pokeemerald-expansion at '+pin+' (GEN_LATEST default).\n// Source: src/data/pokemon/species_info/gen_*_families.h and src/data/abilities.h. No ROM or artwork.\nexport const REFERENCE_PIN='+json.dumps(pin)+';\nexport const REFERENCE_SPECIES='+json.dumps(sorted(species.values()),ensure_ascii=False,separators=(',',':'))+';\nexport const REFERENCE_ABILITIES='+json.dumps(sorted(abilities),ensure_ascii=False,separators=(',',':'))+';\n')
print(len(species),'canonical species,',len(abilities),'abilities,',sum(bool(d) for _,d in abilities),'descriptions')
assert next(x[1] for x in species.values() if x[0]=='Snorlax')==[160,110,65,30,65,110]
