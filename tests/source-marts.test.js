import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectSourceMarts,applySourceMartEdits,validateSourceMartEdits} from '../dist/source-marts.js';
const hall='data/maps/Cerulean_Mart/scripts.inc', other='data/maps/Violet_Mart/scripts.inc';
const source=entries=>new Map(Object.entries(entries).map(([k,v])=>[k,new TextEncoder().encode(v)]));
const text=(f,p)=>new TextDecoder().decode(f.get(p));
function fixtures(){return source({
 'include/constants/items.h':'enum __attribute__((packed)) Item\n{\n    ITEM_NONE = 0,\n    ITEM_POTION = 3,\n    ITEM_SUPER_POTION,\n    ITEM_MAX_POTION,\n};\n#define ITEM_POKE_BALL 1\n#define ITEM_LIST_END 65535\n',
 'data/maps/Cerulean_Mart/map.json':JSON.stringify({object_events:[{script:'First',x:4,y:1}]}),
 [hall]:'First::\n    goto_if_ge VAR_0x8000, 1, Alternate\n    pokemart Stock\n    end\nAlternate::\n    pokemart 0\n    end\n    .align 2\nStock:\n    .2byte ITEM_POTION\n    .2byte ITEM_POKE_BALL\n    pokemartlistend\n',
 [other]:'Second::\n    pokemart Stock\n    end\nThird::\n    pokemart 0\n    end\n',
 'src/shop.c':'static const u16 sShopInventory_ZeroBadges[] = {\n    ITEM_POTION,\n    ITEM_NONE\n};\nstatic const u16 sShopInventory_ZeroBadges_PC[] = {\n    ITEM_SUPER_POTION,\n    ITEM_NONE\n};\nstatic const u16 *const sShopInventories[] = {\n    sShopInventory_ZeroBadges\n};\nstatic const u16 *const sShopInventories_PC[] = {\n    sShopInventory_ZeroBadges_PC\n};\nif (items == NULL) {\n    sMartInfo.itemList = sShopInventories[badgeCount];\n    sMartInfo.itemList = sShopInventories_PC[badgeCount];\n}\n'
});}
const call=(f,l)=>inspectSourceMarts(f).shops.find(c=>c.label===l);
function edit(c,after,scope){return{key:c.key,arg:c.arg,before:c.stock,after,scope};}
function apply(base, ...edits){return applySourceMartEdits(base,base,{sourceMartEdits:edits});}
test('inspects actor and call branches, both native terminators and valid source symbols',()=>{
 const f=fixtures(), c=call(f,'First'), b=call(f,'Alternate');
 assert.equal(c.linked,2); assert.deepEqual(c.actors.map(a=>[a.number,a.x,a.y]),[[1,4,1]]);
 assert.equal(b.actors[0].script,'First');assert.equal(b.dynamicFixed,true);
 const items=inspectSourceMarts(f).items;assert.ok(items.has('ITEM_MAX_POTION'));assert.ok(!items.has('ITEM_LIST_END'));assert.ok(!items.has('ITEM_NONE'));
});
test('per-branch native stock, reorder, remove, add: linked clerk and baseline remain byte intact; reimport sees edited clone',()=>{
 const f=fixtures(), c=call(f,'First'), stock=['ITEM_POKE_BALL','ITEM_MAX_POTION','ITEM_SUPER_POTION'];
 const out=apply(f,edit(c,stock,'isolated'));
 assert.deepEqual(call(out,'First').stock,stock);assert.deepEqual(call(out,'Second').stock,c.stock);
 assert.equal(text(out,other),text(f,other));assert.ok(text(out,hall).includes('Stock:\n    .2byte ITEM_POTION'));
 assert.equal(call(f,'First').arg,'Stock');
});
test('explicit shared export changes both stock call sites and no clerk script',()=>{
 const f=fixtures(), a=call(f,'First'), s=['ITEM_MAX_POTION'];
 const out=apply(f,edit(a,s,'shared'));
 assert.deepEqual(call(out,'First').stock,s);assert.deepEqual(call(out,'Second').stock,s);assert.equal(text(out,other),text(f,other));
});
test('fixed dynamic branch does not modify progression, alternate clerk or selected C tier',()=>{
 const f=fixtures(), c=call(f,'Alternate'), stock=['ITEM_POKE_BALL'];
 const out=apply(f,edit(c,stock,'isolated'));
 assert.deepEqual(call(out,'Alternate').stock,stock);assert.equal(call(out,'Alternate').dynamicFixed,undefined);assert.equal(call(out,'Third').arg,'0');
 assert.equal(text(out,'src/shop.c'),text(f,'src/shop.c'));
 assert.ok(text(out,hall).includes('goto_if_ge VAR_0x8000, 1, Alternate'));
});
test('dedicated shared dynamic tier writes C only; challenge mode and script links preserved',()=>{
 const f=fixtures(), c=call(f,'sShopInventory_ZeroBadges'), stock=['ITEM_SUPER_POTION','ITEM_POKE_BALL'];
 const out=apply(f,edit(c,stock,'shared'));
 assert.deepEqual(call(out,'sShopInventory_ZeroBadges').stock,stock);
 assert.deepEqual(call(out,'sShopInventory_ZeroBadges_PC').stock,['ITEM_SUPER_POTION']);
 assert.equal(text(f,hall),text(out,hall));assert.equal(text(f,other),text(out,other));
});
test('fails closed for unknown item, stale input, duplicate shared edits, bad path, unverified dynamic and improper scope',()=>{
 const f=fixtures(), c=call(f,'First'), tier=call(f,'sShopInventory_ZeroBadges');
 assert.throws(()=>apply(f,edit(c,['ITEM_MADE_UP'],'shared')),/not available/);
 assert.throws(()=>apply(f,{...edit(c,['ITEM_MAX_POTION'],'shared'),before:['ITEM_POKE_BALL']}),/changed/);
 assert.throws(()=>apply(f,edit(c,['ITEM_POTION'],'shared'),edit(call(f,'Second'),['ITEM_POTION'],'shared')),/one shared/);
 assert.throws(()=>apply(f,edit(tier,['ITEM_POTION'],'isolated')),/explicit shared/);
 assert.throws(()=>validateSourceMartEdits({sourceMartEdits:[{...edit(c,['ITEM_POTION'],'shared'),key:'../bad#Label#0'}]}),/Invalid/);
 f.delete('src/shop.c');assert.equal(call(f,'Alternate').stock,null);
});

test('Yellow uses the active conditional include and leaves the byte-identical FRLG fallback alone',()=>{
 const f=fixtures(), overlay='data/pikayellow/maps/Cerulean_Mart/scripts.inc';
 const e=new TextEncoder();
 f.set('Makefile',e.encode('    BUILD_NAME := pikayellow\n'));
 f.set('include/constants/pikayellow_campaign.h',new Uint8Array());
 f.set('data/event_scripts.s',e.encode('.if IS_PIKAYELLOW\n .include "'+overlay+'"\n.elseif IS_FRLG\n .include "'+hall+'"\n.endif\n'));
 f.set(overlay,e.encode(text(f,hall).replace('ITEM_POTION','ITEM_MAX_POTION')));
 const c=call(f,'First');
 assert.equal(c.path,overlay);
 assert.equal(c.actors[0].script,'First');
 assert.equal(c.stock[0],'ITEM_MAX_POTION');
 const out=apply(f,edit(c,['ITEM_SUPER_POTION'],'isolated'));
 assert.deepEqual(call(out,'First').stock,['ITEM_SUPER_POTION']);
 assert.deepEqual(out.get(hall),f.get(hall));
});
