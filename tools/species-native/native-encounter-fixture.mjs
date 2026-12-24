// QA-only reviewed native source harness. Never called by production export.
import {createHash} from 'node:crypto';
const pin='d0ca790f4a5d759de7ecc782b2d85534a5102c3ff90597daf4e7ef8b083eaa7e';
const fixturePin='f5f523fee0d2a7f10886877b190c1c8fbbcc845d2c182238981bf0ffb9ff6b6e';
const path='data/maps/LittlerootTown/scripts.inc';
const sha=b=>createHash('sha256').update(b).digest('hex');
export function nativeEncounterFixture(files,packBytes){
 if(sha(packBytes)!==fixturePin)throw Error('Non-reviewed native QA species fixture');
 const raw=files.get(path);
 if(!raw||sha(raw)!==pin)throw Error('Native QA sign script changed');
 let txt=new TextDecoder('utf-8',{fatal:true}).decode(raw);
 for(const [anchor,target] of [
  ['LittlerootTown_EventScript_BrendansHouseSign::\n','PokeBaconBrowserQAGift'],
  ['LittlerootTown_EventScript_MaysHouseSign::\n','PokeBaconBrowserQAEncounter']
 ]){
  if(txt.split(anchor).length!==2||txt.includes(target))throw Error('Native QA sign anchor mismatch');
  txt=txt.replace(anchor,anchor+'\tgoto '+target+'\n');
 }
 txt+=`\n\nPokeBaconBrowserQAGift::
\tlockall
\tsetflag FLAG_SYS_POKEMON_GET
\tsetflag FLAG_SYS_POKEDEX_GET
\tspecial EnableNationalPokedex
\tgivemon SPECIES_PB_FIXTURE_PBSEED, 5
\tgiveitem ITEM_RARE_CANDY, 1
\tgiveitem ITEM_POKE_BALL, 5
\treleaseall
\tend

PokeBaconBrowserQAEncounter::
\tlockall
\tspecial EnableNationalPokedex
\tsetwildbattle SPECIES_PB_FIXTURE_PBSEED, 2
\tdowildbattle
\treleaseall
\tend
`;
 const out=new TextEncoder().encode(txt);
 files.set(path,out);
 return {path,before:pin,after:sha(out)};
}
