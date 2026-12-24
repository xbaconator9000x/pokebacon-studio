import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {validateHeldRuleItem,allocateHeldRuleItems} from '../dist/source-held-rule-items.js';
import {installReviewedSnag} from '../dist/source-held-form.js';
import {sourceText} from '../dist/source-archive.js';
import {pngSize} from '../dist/source-assets.js';

const item=(id,name='Test Stone')=>({id,name,description:'A held stone.\nGive it to a Pokemon\nto hold.',price:25,enabled:true,install:'new',slot:null,holdSourceId:0,pocket:1,spriteGroupId:'art-'+id});
const icon=id=>({id:'art-'+id,kind:'item',normal:['#000000','#123456',...Array(14).fill('#ffffff')],views:{item:{width:24,height:24,frames:[Array.from({length:576},(_,i)=>i===300?1:0)]}}});
const make=(ids=['a'])=>({authoring:{items:ids.map(id=>item(id))},spriteStudio:{groups:ids.map(icon),drafts:{}}});
test('hold-only project item validates safe text, price, saved coherent artwork; rejects unsupported definitions',()=>{
 const p=make(),d=validateHeldRuleItem(p,'item:a');
 assert.equal(d.name,'Test Stone');assert.equal(d.price,25);assert.equal(d.pixels[300],1);p.authoring.items[0].sourceHash='metadata-from-open-rom';assert.equal(validateHeldRuleItem(p,'item:a').name,'Test Stone');
 p.spriteStudio.drafts['custom:art-a:item:0']={width:24,height:24,layers:[{pixels:[...d.pixels]}]};
 assert.equal(validateHeldRuleItem(p,'item:a').pixels[300],1);
 p.spriteStudio.drafts['custom:art-a:item:0'].layers[0].pixels[301]=1;
 assert.throws(()=>validateHeldRuleItem(p,'item:a'),/completed icon/);
 for(const patch of [{install:'replace'},{recipe:{}},{holdSourceId:2},{holdParam:8},{pocket:2},{enabled:false},{slot:5},{expand:true},{name:'Unsafe \"new\"'},{name:'12345678901234'},{price:-1},{price:1.5},{price:65536},{description:'bad\\n escape'},{description:'123456789012345678901'},{description:'1\n2\n3\n4'}]){
   const q=make();Object.assign(q.authoring.items[0],patch);assert.throws(()=>validateHeldRuleItem(q,'item:a'),undefined,JSON.stringify(patch));
 }
 const blank=make();blank.spriteStudio.groups[0].views.item.frames[0].fill(0);assert.throws(()=>validateHeldRuleItem(blank,'item:a'),/nonblank/);
 assert.throws(()=>validateHeldRuleItem(make(),'item:missing'),/Missing/);
 assert.throws(()=>allocateHeldRuleItems(new Map(),new Map(),'pokeemerald',make(),['item:a']),/reviewed Emerald/);
 assert.throws(()=>allocateHeldRuleItems(new Map(),new Map(),'pokeemerald',make(),['item:a','item:b','item:c','item:d','item:e']),/four/);
});
const root=process.env.PB_HELD_ITEM_SOURCE_DIR;
test('exact native source fixture allocates deterministic appended icon/data rows, with and without Snag', {skip:!root},()=>{
 const paths=['src/data/pokemon/form_change_tables.h','src/data/pokemon/species_info/gen_4_families.h','src/pokemon.c','src/party_menu.c','include/constants/items.h','src/data/items.h','src/data/graphics/items.h','include/graphics.h'];
 const original=new Map(paths.map(p=>[p,new Uint8Array(fs.readFileSync(path.join(root,p)))])),project=make(['z','a','b','q']);
 const refs=['item:z','item:a','item:b','item:q','item:a'];
 for(const useSnag of [false,true]){
   const base=useSnag?installReviewedSnag(original,original,'pokeemerald'):original;
   const result=allocateHeldRuleItems(original,base,'pokeemerald',project,refs);
   assert.deepEqual([...result.bindings],['a','b','q','z'].map((v,i)=>['item:'+v,'ITEM_PB_CUSTOM_'+i]));
   assert.deepEqual(result.rows.map(x=>x.id),[874,875,876,877].map(x=>x+(useSnag?1:0)));
   const c=sourceText(result.files.get('include/constants/items.h'));
   assert.match(c,new RegExp('ITEM_GLIMMORANITE = 873,\\s+'+(useSnag?'ITEM_PB_SNAG,\\s+':'')+'ITEM_PB_CUSTOM_0,\\s+ITEM_PB_CUSTOM_1,\\s+ITEM_PB_CUSTOM_2,\\s+ITEM_PB_CUSTOM_3,\\s+ITEMS_COUNT,'));
   assert.equal(sourceText(original.get('include/constants/items.h')).includes('ITEM_PB_CUSTOM_'),false);
   for(let i=0;i<4;i++){
      const png=result.files.get('graphics/items/icons/pb_custom_item_'+i+'.png'),palette=result.files.get('graphics/items/icon_palettes/pb_custom_item_'+i+'.pal');
      assert.deepEqual(pngSize(png),{width:24,height:24});assert.match(sourceText(palette),/^JASC-PAL\r\n0100\r\n16\r\n0 0 0\r\n18 52 86\r\n/);
      const row=sourceText(result.files.get('src/data/items.h')).split('[ITEM_PB_CUSTOM_'+i+'] =')[1].split('    },')[0];
      assert.match(row,/\.price = 25/);assert.match(row,/ItemUseOutOfBattle_CannotUse/);assert.match(row,/ITEM_TYPE_HELD_ITEM/);assert.doesNotMatch(row,/holdEffect|battleUsage/);
   }
   assert.throws(()=>allocateHeldRuleItems(original,result.files,'pokeemerald',project,['item:a']),/conflicting/);
 }
 const changed=new Map(original),data=original.get('src/data/items.h').slice();data[0]^=1;changed.set('src/data/items.h',data);
 assert.throws(()=>allocateHeldRuleItems(original,changed,'pokeemerald',project,['item:a']),/conflicting/);
 const collision=new Map(original).set('graphics/items/icons/pb_custom_item_0.png',new Uint8Array(1));
 assert.throws(()=>allocateHeldRuleItems(original,collision,'pokeemerald',project,['item:a']),/already exists/);
});
