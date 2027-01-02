import test from 'node:test';import assert from 'node:assert/strict';
import {sortItemChoices,itemDisplayName,itemSearchMatch,bindItemPickerSearch} from '../dist/item-picker-order.js';
test('item choices alphabetise actual display names, pin defaults, retain IDs, and never reorder source arrays',()=>{
 const rows=[{id:'ITEM_ZINC',name:'Zinc'},{id:'',name:'None'},{id:'ITEM_TM10',name:'TM10'},{id:'ITEM_POKE_BALL',name:'Poké Ball'},{id:'ITEM_TM2',name:'TM2'},{id:'ITEM_APPLE',name:'Apple'},{id:'ITEM_DUPLICATE_B',name:'Apple'},{id:0,name:'Native default'}],before=structuredClone(rows);
 assert.deepEqual(sortItemChoices(rows).map(r=>r.id),['',0,'ITEM_APPLE','ITEM_DUPLICATE_B','ITEM_POKE_BALL','ITEM_TM2','ITEM_TM10','ITEM_ZINC']);
 assert.deepEqual(rows,before);assert.equal(sortItemChoices(rows)[2],rows[5]);
 assert.equal(itemDisplayName('ITEM_POKE_BALL'),'Poké Ball');assert.equal(itemDisplayName('ITEM_PP_UP'),'PP Up');assert.equal(itemDisplayName('ITEM_EXP_SHARE'),'Exp. Share');assert.equal(itemDisplayName('ITEM_CUSTOM','Custom name'),'Custom name');
 assert.equal(itemSearchMatch('pokeball','Poké Ball','ITEM_POKE_BALL'),true);assert.equal(itemSearchMatch('rare candy','Rare Candy','ITEM_RARE_CANDY'),true);assert.equal(itemSearchMatch('item_rare_candy','Rare Candy','ITEM_RARE_CANDY'),true);assert.equal(itemSearchMatch('zinc','Poké Ball','ITEM_POKE_BALL'),false);
});
test('filtering a mounted item picker retains the current native ID and pinned blanks, Enter never submits',()=>{
 const all=[{value:'ITEM_ZINC',textContent:'Zinc'},{value:'',textContent:'None'},{value:'ITEM_POTION',textContent:'Potion'},{value:'ITEM_RARE_CANDY',textContent:'Rare Candy'}];
 const select={options:[...all],value:'ITEM_ZINC',replaceChildren(...nodes){this.options=nodes;this.value=nodes[0]?.value||'';}},handlers=new Map(),search={value:'',addEventListener(t,fn){handlers.set(t,fn);}};
 const mounted=bindItemPickerSearch(search,select);assert.deepEqual(select.options.map(x=>x.value),['','ITEM_POTION','ITEM_RARE_CANDY','ITEM_ZINC']);assert.equal(select.value,'ITEM_ZINC');
 search.value='rare candy';handlers.get('input')();assert.deepEqual(select.options.map(x=>x.value),['','ITEM_RARE_CANDY','ITEM_ZINC']);assert.equal(select.value,'ITEM_ZINC');
 let prevented=false,stopped=false;handlers.get('keydown')({key:'Enter',preventDefault(){prevented=true;},stopPropagation(){stopped=true;}});assert.ok(prevented&&stopped);assert.equal(select.value,'ITEM_ZINC');
 select.value='ITEM_RARE_CANDY';search.value='';handlers.get('input')();assert.equal(select.value,'ITEM_RARE_CANDY');mounted.reset('ITEM_POTION');assert.equal(select.value,'ITEM_POTION');assert.equal(search.value,'');assert.deepEqual(all.map(x=>x.value),['ITEM_ZINC','','ITEM_POTION','ITEM_RARE_CANDY']);
});
