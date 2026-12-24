import {crc32} from './zip.js';
import {sourceBytes,sourceText} from './source-archive.js';
import {allocateHeldRuleItems,validateHeldRuleItem} from './source-held-rule-items.js';
import {installReviewedSnag} from './source-held-form.js';
export const HELD_RULE_LIMIT=16, HELD_EFFECT_LIMIT=4;
const PROFILE=Object.freeze({"src/pokemon.c": [238018, 1155525793], "include/pokemon.h": [40176, 1122775041], "src/pokemon_summary_screen.c": [159927, 57816211], "src/battle_util.c": [424256, 1027935929], "src/type_icons.c": [16089, 1014563003], "src/party_menu.c": [285984, 3999407791], "src/pokemon_storage_system.c": [293359, 2976387325], "include/constants/species.h": [55257, 490257743], "include/constants/items.h": [30655, 533313391], "include/constants/pokemon.h": [15671, 1205213847]});
const stable=/^[a-z0-9][a-z0-9_-]{0,39}:[a-z0-9][a-z0-9_-]{0,79}$/;
const portable=v=>typeof v==='string'&&v.startsWith('portable:')&&stable.test(v.slice(9));
const nativeSpecies=v=>typeof v==='string'&&/^SPECIES_[A-Z0-9_]+$/.test(v)&&!['SPECIES_NONE','SPECIES_EGG'].includes(v);
const nativeItem=v=>typeof v==='string'&&/^ITEM_[A-Z0-9_]+$/.test(v)&&v!=='ITEM_NONE';
const itemRef=v=>nativeItem(v)||typeof v==='string'&&/^item:[A-Za-z0-9:_-]{1,100}$/.test(v);
const speciesRef=v=>nativeSpecies(v)||portable(v);
const types=['NORMAL','FIGHTING','FLYING','POISON','GROUND','ROCK','BUG','GHOST','STEEL','FIRE','WATER','GRASS','ELECTRIC','PSYCHIC','ICE','DRAGON','DARK','FAIRY'].map(v=>'TYPE_'+v);
const label=s=>s.replace(/^(SPECIES|ITEM|TYPE)_/,'').replaceAll('_',' ').toLowerCase().replace(/\b[a-z]/g,c=>c.toUpperCase());
const check=(ok,message)=>{if(!ok)throw Error(message);};
export function heldRuleSourceSupported(files,engine){return engine==='pokeemerald'&&Object.entries(PROFILE).every(([p,[n,c]])=>files?.get(p)?.length===n&&crc32(files.get(p))===c);}
function symbols(text,prefix){return [...new Set([...text.matchAll(new RegExp('^\\s*('+prefix+'_[A-Z0-9_]+)\\s*(?:=|,)', 'gm'))].map(m=>m[1]))];}
export function heldRuleOptions(files,project={}){
 const get=p=>files?.has(p)?sourceText(files.get(p)):'';
 const species=symbols(get('include/constants/species.h'),'SPECIES').filter(nativeSpecies).map(v=>[v,label(v)]);
 for(const g of project.spriteStudio?.groups||[])if(g.portableSpecies?.key)species.push(['portable:'+g.portableSpecies.key,g.name+' (portable)']);
 const items=symbols(get('include/constants/items.h'),'ITEM').filter(nativeItem).map(v=>[v,label(v)]);
 if(!items.some(([v])=>v==='ITEM_PB_SNAG'))items.push(['ITEM_PB_SNAG','Snag (reviewed new item)']);
 for(const i of project.authoring?.items||[])if(i.id)items.push(['item:'+i.id,i.name+' (project item)']);
 return {species,items,types:types.map(v=>[v,label(v)])};
}
export function validateHeldRules(s){
 if(s.heldRules===undefined)return;const rows=s.heldRules;
 check(Array.isArray(rows)&&rows.length<=HELD_RULE_LIMIT,'Invalid held-item rule list (maximum 16).');
 const ids=new Set();
 for(const r of rows){
  check(r&&Object.keys(r).every(k=>['id','selector','item','effects'].includes(k))&&typeof r.id==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(r.id)&&!ids.has(r.id),'Invalid or duplicate held-item rule ID.');ids.add(r.id);
  const sel=r.selector;check(sel&&Object.keys(sel).every(k=>['kind','ref'].includes(k))&&['species','line','all'].includes(sel.kind)&&(sel.kind==='all'?sel.ref===undefined:speciesRef(sel.ref)),'Invalid held-item target selector.');
  check(itemRef(r.item)&&Array.isArray(r.effects)&&r.effects.length>0&&r.effects.length<=HELD_EFFECT_LIMIT,'Invalid held item or ordered effect list.');
  let speciesCount=0;
  for(const e of r.effects){check(e&&typeof e==='object','Invalid held-item effect.');if(e.kind==='type')check(Object.keys(e).length===3&&['primary','secondary','both'].includes(e.slot)&&types.includes(e.type),'Invalid held-item type effect.');else if(e.kind==='species'){check(Object.keys(e).length===2&&speciesRef(e.ref)&&++speciesCount===1,'Choose no more than one species or form substitution in a rule.');}else throw Error('Unknown held-item effect.');}
 }
}
function nativeRecord(files,symbol){
 for(const [name,b] of files){if(!/^src\/data\/pokemon\/species_info(?:\/[^/]+)?\.h$/.test(name))continue;const t=sourceText(b),key='['+symbol+'] =';const i=t.indexOf(key);if(i<0)continue;const end=t.indexOf('\n    },',i);if(end<0)continue;const body=t.slice(i,end);const growth=/\.growthRate\s*=\s*(GROWTH_[A-Z_]+)/.exec(body)?.[1];return {growth,formTable:/\.formChangeTable\s*=/.test(body)};}return null;
}
export function reviewHeldRules(original,files,s,project,nativeSpecies){
 validateHeldRules(s);if(!s.heldRules?.length)return [];
 check(heldRuleSourceSupported(original,s.engine),'General held-item rules require the exact reviewed Emerald Expansion 1.17.2 source.');
 check(!s.heldForms?.length&&s.nativeSpecies?.heldFormItem===undefined,'Build generalized held rules separately from legacy held-form overrides.');
 const options=heldRuleOptions(files,project),speciesSet=new Set(options.species.map(r=>r[0])),items=new Set(options.items.map(r=>r[0])),installed=new Map((nativeSpecies?.species||[]).map(r=>[r.key,r.symbol]));
 const resolve=ref=>{if(portable(ref)){const sym=installed.get(ref.slice(9));check(sym,'Select and install the portable species before binding this held-item rule.');return sym;}check(speciesSet.has(ref),'Unknown native Pokémon/form: '+ref);return ref;};
 const seen=new Set();
 return s.heldRules.map(r=>{
  check(items.has(r.item),'Unknown held item: '+r.item);
  if(r.item.startsWith('item:'))validateHeldRuleItem(project,r.item);
  const target=r.selector.kind==='all'?null:resolve(r.selector.ref),key=r.selector.kind+':'+target+':'+r.item;check(!seen.has(key),'Duplicate held-item selector and item; order or combine effects instead.');seen.add(key);
  let primary=null,secondary=null,result=null;
  for(const e of r.effects){if(e.kind==='type'){if(e.slot!=='secondary')primary=e.type;if(e.slot!=='primary')secondary=e.type;}else result=resolve(e.ref);}
  if(result){
   check(r.selector.kind==='species','Line/all species substitutions are draft-only; select one exact species/form for a native replacement.');
   check(target!==result,'A substitution must select a different species/form.');
   const a=nativeRecord(files,target),b=nativeRecord(files,result);
   check(a?.growth&&a.growth===b?.growth,'Species substitution requires matching reviewed growth rates (protects level and XP).');
   check(!a.formTable&&!b.formTable,'Species substitution with native form tables is not yet reviewed; use an existing native held-form rule or a type effect.');
   check(r.item.startsWith('item:')||['ITEM_LEAF_STONE','ITEM_FIRE_STONE','ITEM_WATER_STONE','ITEM_THUNDER_STONE','ITEM_ICE_STONE','ITEM_MOON_STONE','ITEM_SUN_STONE','ITEM_SHINY_STONE','ITEM_DUSK_STONE','ITEM_DAWN_STONE','ITEM_PB_SNAG','ITEM_DRACO_PLATE'].includes(r.item),'Species substitution requires a reviewed nonconsumable trigger (stone, Draco Plate or Snag). Other triggers remain draft-only.');
  }
  return {id:r.id,kind:r.selector.kind,target,item:r.item,primary,secondary,result};
 });
}
export function applyGeneralHeldRules(original,files,s,project,nativeSpecies){
 const rules=reviewHeldRules(original,files,s,project,nativeSpecies);
 if(!rules.length)return {files,rules};
 let next=new Map(files);
 if(rules.some(r=>r.item==='ITEM_PB_SNAG'))next=installReviewedSnag(original,next,s.engine);
 const allocated=allocateHeldRuleItems(original,next,s.engine,project,rules.filter(r=>r.item.startsWith('item:')).map(r=>r.item));
 next=allocated.files;
 for(const r of rules)if(allocated.bindings.has(r.item)){r.projectItem=r.item;r.item=allocated.bindings.get(r.item);}
 const edit=(p,a,b)=>{const t=sourceText(next.get(p));check(t.split(a).length===2,'Reviewed held-rule source anchor changed: '+p);next.set(p,sourceBytes(t.replace(a,b)));};
 const C=rules.map(r=>'{'+({species:0,line:1,all:2}[r.kind])+', '+(r.target||'SPECIES_NONE')+', '+r.item+', '+(r.primary||'TYPE_NONE')+', '+(r.secondary||'TYPE_NONE')+', '+(r.result||'SPECIES_NONE')+'}').join(',\n    ');
 const code=`
struct PbHeldRule { u8 kind; enum Species target; enum Item item; enum Type type1,type2; enum Species result; };
static const struct PbHeldRule sPbHeldRules[] = {
    ${C}
};
struct PbHeldRootCache { enum Species species,root; };
static EWRAM_DATA struct PbHeldRootCache sPbHeldRoots[32] = {0};
static enum Species PbHeldLineRoot(enum Species species)
{
    species=GET_BASE_SPECIES_ID(species);
    u32 slot=species%ARRAY_COUNT(sPbHeldRoots);
    if(sPbHeldRoots[slot].species==species) return sPbHeldRoots[slot].root;
    enum Species root=species;
    for(unsigned i=0;i<4;i++)
    {
        enum Species parent=GetSpeciesPreEvolution(root);
        if(parent==SPECIES_NONE || parent==root) break;
        root=GET_BASE_SPECIES_ID(parent);
    }
    sPbHeldRoots[slot].species=species;sPbHeldRoots[slot].root=root;
    return root;
}
static const struct PbHeldRule *PbHeldRuleFor(enum Species canonical, enum Item item)
{
    if (canonical == SPECIES_NONE || canonical == SPECIES_EGG || item == ITEM_NONE) return NULL;
    for (unsigned i=0; i<ARRAY_COUNT(sPbHeldRules); ++i)
    {
        const struct PbHeldRule *r = &sPbHeldRules[i];
        if (r->item == item && (r->kind==2 || r->target==canonical || (r->kind==1 && PbHeldLineRoot(r->target)==PbHeldLineRoot(canonical)))) return r;
    }
    return NULL;
}
enum Species PbHeldSpecies(enum Species canonical, enum Item item)
{
    const struct PbHeldRule *r = PbHeldRuleFor(canonical,item);
    if (!r || !r->result || !IsSpeciesEnabled(r->result)) return canonical;
    return r->result;
}
enum Type PbHeldType(enum Species canonical, enum Item item, u8 slot, enum Type fallback)
{
    const struct PbHeldRule *r = PbHeldRuleFor(canonical,item);
    if (!r || slot>1) return fallback;
    enum Type value = slot==0 ? r->type1 : r->type2;
    return value == TYPE_NONE ? fallback : value;
}
enum Type PbHeldMonType(struct Pokemon *mon, u8 slot)
{
    return PbHeldType(GetMonData(mon,MON_DATA_PB_CANONICAL_SPECIES),GetMonData(mon,MON_DATA_HELD_ITEM),slot,GetSpeciesType(GetMonData(mon,MON_DATA_SPECIES),slot));
}
`;
 // Canonical species is kept in the original encrypted record. The temporary species view is derived from the currently held item.
 edit('include/pokemon.h','    MON_DATA_EVOLUTION_TRACKER,','    MON_DATA_EVOLUTION_TRACKER,\n    MON_DATA_PB_CANONICAL_SPECIES,');
 edit('include/pokemon.h','enum Type GetSpeciesType(enum Species species, u8 slot);','enum Type GetSpeciesType(enum Species species, u8 slot);\nenum Species PbHeldSpecies(enum Species canonical, enum Item item);\nenum Type PbHeldType(enum Species canonical, enum Item item, u8 slot, enum Type fallback);\nenum Type PbHeldMonType(struct Pokemon *mon, u8 slot);');
 edit('src/pokemon.c','enum Type GetSpeciesType(enum Species species, u8 slot)\n{',code+'\nenum Type GetSpeciesType(enum Species species, u8 slot)\n{');
 edit('src/pokemon.c','retVal = IsBadEgg(boxMon) ? SPECIES_EGG : GetSubstruct0(boxMon)->species;','retVal = IsBadEgg(boxMon) ? SPECIES_EGG : (IsEggOrBadEgg(boxMon) ? GetSubstruct0(boxMon)->species : PbHeldSpecies(GetSubstruct0(boxMon)->species,GetSubstruct0(boxMon)->heldItem));\n            break;\n        case MON_DATA_PB_CANONICAL_SPECIES:\n            retVal = GetSubstruct0(boxMon)->species;');
 edit('src/pokemon.c','if (retVal && IsEggOrBadEgg(boxMon))\n                retVal = SPECIES_EGG;','if (retVal && IsEggOrBadEgg(boxMon))\n                retVal = SPECIES_EGG;\n            else retVal = PbHeldSpecies(retVal,GetSubstruct0(boxMon)->heldItem);');
 edit('src/pokemon.c','    case MON_DATA_SPECIES_OR_EGG:\n        break;\n    default:', '    case MON_DATA_SPECIES_OR_EGG:\n        break;\n    case MON_DATA_HELD_ITEM:\n    {\n        enum Species prior=GetMonData(mon,MON_DATA_SPECIES);\n        SetBoxMonData(&mon->box,field,data);\n        if (mon->level && prior!=GetMonData(mon,MON_DATA_SPECIES)) CalculateMonStats(mon);\n        break;\n    }\n    default:');
 edit('src/pokemon.c','            SET16(substruct0->species);\n            if (substruct0->species)','            if (PbHeldSpecies(substruct0->species,substruct0->heldItem)==substruct0->species) SET16(substruct0->species);\n            if (substruct0->species)');
 edit('src/pokemon.c','    enum Item heldItem = GetMonData(mon, MON_DATA_HELD_ITEM, 0);\n    u32 level','    if (GetMonData(mon,MON_DATA_PB_CANONICAL_SPECIES)!=species) return SPECIES_NONE; // temporary held forms cannot evolve\n    enum Item heldItem = GetMonData(mon, MON_DATA_HELD_ITEM, 0);\n    u32 level');
 edit('src/pokemon.c','    enum Species targetSpecies = GetFormChangeTargetSpecies(mon, method);','    if (currentSpecies!=GetMonData(mon,MON_DATA_PB_CANONICAL_SPECIES)) return FALSE;\n    enum Species targetSpecies = GetFormChangeTargetSpecies(mon, method);');
 edit('src/pokemon.c','    enum Species targetSpecies = GetFormChangeTargetSpeciesBoxMon(boxMon, method);','    if (currentSpecies!=GetBoxMonData(boxMon,MON_DATA_PB_CANONICAL_SPECIES)) return FALSE;\n    enum Species targetSpecies = GetFormChangeTargetSpeciesBoxMon(boxMon, method);');
 // Refresh real native party and PC graphical views, even when the effective species changed inside the held-item setter.
 edit('src/party_menu.c','    if (TryFormChange(mon, FORM_CHANGE_ITEM_HOLD, trainer))\n    {\n        enum Species species = GetMonData(mon, MON_DATA_SPECIES);\n        PlayCry_NormalNoDucking(species, 0, CRY_VOLUME_RS, CRY_VOLUME_RS);','    bool32 changed=TryFormChange(mon, FORM_CHANGE_ITEM_HOLD, trainer);\n    {\n        enum Species species = GetMonData(mon, MON_DATA_SPECIES);\n        if (changed) PlayCry_NormalNoDucking(species, 0, CRY_VOLUME_RS, CRY_VOLUME_RS);');
 edit('src/pokemon_storage_system.c','    if (TryBoxMonFormChange(boxMon, FORM_CHANGE_ITEM_HOLD))\n        sRefreshDisplayMonGfx = TRUE;\n    UpdateSpeciesSpritePSS(boxMon);','    TryBoxMonFormChange(boxMon, FORM_CHANGE_ITEM_HOLD);\n    sRefreshDisplayMonGfx = TRUE;\n    UpdateSpeciesSpritePSS(boxMon);');
 edit('src/pokemon_summary_screen.c','SetTypeSpritePosAndPal(GetSpeciesType(summary->species, 0), 120, 48, SPRITE_ARR_ID_TYPE);\n        if (GetSpeciesType(summary->species, 0) != GetSpeciesType(summary->species, 1))\n        {\n            SetTypeSpritePosAndPal(GetSpeciesType(summary->species, 1), 160, 48, SPRITE_ARR_ID_TYPE + 1);','SetTypeSpritePosAndPal(PbHeldMonType(&sMonSummaryScreen->currentMon,0), 120, 48, SPRITE_ARR_ID_TYPE);\n        if (PbHeldMonType(&sMonSummaryScreen->currentMon,0) != PbHeldMonType(&sMonSummaryScreen->currentMon,1))\n        {\n            SetTypeSpritePosAndPal(PbHeldMonType(&sMonSummaryScreen->currentMon,1), 160, 48, SPRITE_ARR_ID_TYPE + 1);');
 edit('src/battle_util.c','    types[2] = gBattleMons[battler].types[2];\n\n    // Roost.','    types[2] = gBattleMons[battler].types[2];\n    enum Species canonical = GetMonData(GetBattlerMon(battler),MON_DATA_PB_CANONICAL_SPECIES);\n    for (unsigned i=0;i<2;i++) types[i]=PbHeldType(canonical,gBattleMons[battler].item,i,types[i]);\n\n    // Roost.');
 edit('src/battle_util.c','enum Species speciesDef = GetMonData(mon, MON_DATA_SPECIES);\n    enum Type type1 = GetSpeciesType(speciesDef, 0);\n    enum Type type2 = GetSpeciesType(speciesDef, 1);','enum Type type1 = PbHeldMonType(mon,0);\n    enum Type type2 = PbHeldMonType(mon,1);');
 // Nonconsumable virtual species triggers cannot be swapped into/out of the active battle, analogous to existing form items.
 edit('src/battle_util.c','    if (ItemIsMail(itemId))\n        return FALSE;','    enum Species fromCanonical=GetMonData(GetBattlerMon(fromBattler),MON_DATA_PB_CANONICAL_SPECIES);\n    enum Species otherCanonical=GetMonData(GetBattlerMon(battler),MON_DATA_PB_CANONICAL_SPECIES);\n    if (PbHeldSpecies(fromCanonical,itemId)!=fromCanonical || PbHeldSpecies(otherCanonical,itemId)!=otherCanonical) return FALSE;\n    if (ItemIsMail(itemId))\n        return FALSE;');
 edit('src/type_icons.c','    return gBattleMons[battlerId].types[typeNum];','    return PbHeldType(GetMonData(mon,MON_DATA_PB_CANONICAL_SPECIES),gBattleMons[battlerId].item,typeNum,gBattleMons[battlerId].types[typeNum]);');
 return {files:next,rules};
}
