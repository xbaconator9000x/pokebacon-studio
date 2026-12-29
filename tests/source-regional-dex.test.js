import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {regionalDexOptions,applyRegionalDexOption,transformRegionalDexText,regionalDexPatchEdits,isRegionalDexOption} from '../dist/source-regional-dex.js';
import {sourceBytes} from '../dist/source-archive.js';
const id='src/pokedex_plus_hgss.c::POKEBACON_MAP_REGIONAL_DEX_UI';
const path='src/pokedex_plus_hgss.c';
const edits=regionalDexPatchEdits();
function count(s,a){return s.split(a).length-1}
// Build a synthetic source-shape witness from the exact, small public anchors,
// without including actual ROM/source assets. It exercises the transformation
// contract, but is deliberately not accepted as an actual native source profile.
function synthetic(){
 let s='';
 for(const [a,,n] of edits){
   const existing=count(s,a);
   assert(existing<=n);
   for(let i=existing;i<n;i++)s+='\n/* synthetic boundary */\n'+a+'\n';
 }
 return s;
}
test('regional Dex source anchors transform and reverse a synthetic UI model',()=>{
 const input=synthetic(),out=transformRegionalDexText(input,true);
 assert.equal(transformRegionalDexText(out,false),input);
 assert.match(out,/GetDisplayedDexRegion\(void\)/);
 assert.match(out,/KantoToNationalOrder\(num\)/);
 assert.match(out,/HoennToNationalOrder\(num\)/);
 assert.match(out,/JohtoToNationalOrder\(num\)/);
 assert.match(out,/GetKantoPokedexCount\(caseID\)/);
 assert.match(out,/GetHoennPokedexCount\(caseID\)/);
 assert.match(out,/GetJohtoPokedexCount\(caseID\)/);
 assert.equal(count(out,'IsDisplayedDexMember(temp_dexNum, temp_isHoennDex)'),5);
 assert.equal(count(out,'CreateDisplayedDexHeading(LIST_RIGHT_SIDE_TEXT_X'),2);
 assert.match(out,/KANTO DEX/);assert.match(out,/HOENN DEX/);
 assert.match(out,/if \(!IS_HNS \|\| !regional\)/);
 assert.match(out,/NationalToObtainableOrder\(num\) != 0 \|\| NationalToRegionalOrder\(num\) != 0/);
 assert.match(out,/pokemonListCount > 1/);
 assert.match(out,/if \(IS_HNS && temp_isHoennDex && !sPokedexView->pokemonListCount\)/);
});
test('reject missing or duplicate anchors, no partial mutation',()=>{
 const input=synthetic(),[first]=edits;
 assert.throws(()=>transformRegionalDexText(input.replace(first[0],'/* different include */'),true),/anchors changed/);
 assert.throws(()=>transformRegionalDexText(input+'\n'+first[0],true),/anchors changed/);
 assert.throws(()=>transformRegionalDexText(input,false),/anchors changed/);
});
test('unsupported and forged source profiles fail closed, unchanged when not queued',()=>{
 assert(isRegionalDexOption(id));assert(!isRegionalDexOption('some-other-option'));
 const fake=new Map([[path,sourceBytes(synthetic())],['Makefile',sourceBytes('GAME_VERSION := POKEMON_HNS')]]);
 for(const engine of ['pokefirered','pokeemerald','cfru','shiny']){
   assert.deepEqual(regionalDexOptions(fake,engine),[]);
   assert.equal(applyRegionalDexOption(fake,engine,{}),fake);
   assert.throws(()=>applyRegionalDexOption(fake,engine,{[id]:true}),/reviewed Heart & Soul/);
   assert.throws(()=>applyRegionalDexOption(fake,engine,{[id]:'true'}),/Invalid regional/);
 }
});
test('source feature included in offline core and applied by real feature workflow',()=>{
 const sw=readFileSync(new URL('../dist/sw.js',import.meta.url),'utf8');
 assert.match(sw,/'\.\/source-regional-dex\.js'/);
 const source=readFileSync(new URL('../dist/source-features.js',import.meta.url),'utf8');
 assert.match(source,/rows\.unshift\(\.\.\.regionalDexOptions\(files,engine\)/);
 assert.match(source,/applyRegionalDexOption\(applySourceGameplayOptions/);
 assert.match(source,/!isRegionalDexOption\(r\.id\)/);
});

test('summary UI transformation is scoped to the portrait number and reverses exactly',async()=>{
 const {regionalSummaryPatchEdits,transformRegionalSummaryText}=await import('../dist/source-regional-dex.js');
 const anchors=regionalSummaryPatchEdits();let input=anchors.map(([a])=>a).join('\n');
 const output=transformRegionalSummaryText(input,true);
 assert.equal(transformRegionalSummaryText(output,false),input);
 assert.match(output,/if \(!IS_HNS \|\| IsNationalPokedexEnabled\(\)\)/);
 assert.match(output,/return SpeciesToPokedexNum\(species\)/);
 assert.match(output,/SpeciesToNationalPokedexNum\(species\)/);
 for(const region of ['KANTO','HOENN','JOHTO'])assert.match(output,new RegExp(region+'_DEX_COUNT - 1'));
 assert.match(output,/return number <= limit \? number : 0/);
 assert.equal(count(output,'GetDisplayedSummaryDexNumber(summary->species)'),1);
 assert.throws(()=>transformRegionalSummaryText(input.replace(anchors[0][0],'other include'),true),/anchors changed/);
 assert.throws(()=>transformRegionalSummaryText(input+'\n'+anchors[0][0],true),/anchors changed/);
 assert.throws(()=>transformRegionalSummaryText(input,false),/anchors changed/);
});

test('summary option is explicitly recognized and fails closed without reviewed source',()=>{
 const sid='src/pokemon_summary_screen.c::POKEBACON_MAP_SUMMARY_DEX_UI';
 assert(isRegionalDexOption(sid));
 const files=new Map([['src/pokemon_summary_screen.c',sourceBytes('not a reviewed source')]]);
 assert.deepEqual(regionalDexOptions(files,'pokeemerald'),[]);
 assert.equal(applyRegionalDexOption(files,'pokeemerald',{}),files);
 assert.throws(()=>applyRegionalDexOption(files,'pokeemerald',{[sid]:true}),/reviewed/);
 assert.throws(()=>applyRegionalDexOption(files,'pokeemerald',{[sid]:1}),/Invalid/);
 const source=readFileSync(new URL('../dist/source-features.js',import.meta.url),'utf8');
 assert.match(source,/POKEBACON_MAP_SUMMARY_DEX_UI:\['POKEBACON_MAP_REGIONAL_DEX_UI'\]/);
});
