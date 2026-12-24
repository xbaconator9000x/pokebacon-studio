import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {MENU_FAMILIES,newMenuStudio,draftMenu,validateMenuStudio,menuStudioFor,identifyMenuDonor,inspectMenuDonor,useMenuDonor,catalogueFamilies,battleTemplateCompatibility,prepareNativeBattleTemplate,writeNativeBattleTemplate} from '../dist/menu-studio-model.js';
import {GbaMaps} from '../dist/rom.js';
import {buildRom} from '../dist/rom-writer.js';
import {findBattlePanel} from '../dist/battle-panel.js';
import {digestBytes} from '../dist/playtest-core.js';
test('all independent menu designs validate and survive JSON exchange',()=>{
 const p=newMenuStudio();for(const f of Object.keys(MENU_FAMILIES))p.menus[f]=draftMenu(f);
 assert.deepEqual(validateMenuStudio(JSON.parse(JSON.stringify(p))),p);
 assert.deepEqual(menuStudioFor({authoring:{presentation:{menuStudio:p}}}),p);
 assert.notEqual(p.menus.summary.elements,p.menus.party.elements);
 assert.equal(p.menus.menu.donor,null);assert.equal(catalogueFamilies('summary').length,20);
});
test('metadata is typed, bounded and cannot add native code or unrecognised families',()=>{
 const fresh=()=>({format:'pokebacon-menu-studio',version:1,menus:{battle:draftMenu('battle')}});
 for(const edit of [p=>p.menus.battle.elements[0].width=241,p=>p.menus.battle.elements[0].text='x'.repeat(161),p=>p.menus.battle.elements[0].kind='javascript',p=>p.menus.battle.nativePalette=Array(32).fill('#000000'),p=>p.menus.battle.rom=[1,2],p=>p.menus.ghost=draftMenu('battle'),p=>p.menus.battle.donor={sha256:'x',name:'x',revision:'x',game:'unknown'}]){
  const p=fresh();edit(p);assert.throws(()=>validateMenuStudio(p));
 }
});
test('unknown and spoofed ROM builds remain draft-only',async()=>{
 const b=new Uint8Array(0x400);b.set([...Buffer.from('BPRE')],0xac);
 const info=await identifyMenuDonor(b,'Unreviewed.gba');assert.equal(info.game,'unknown');assert.match(info.sha256,/^[a-f0-9]{64}$/);
 const result=await inspectMenuDonor(b,'Unreviewed');assert.deepEqual(result.families,{});
 assert.equal((await battleTemplateCompatibility(b,b)).ok,false);
 await assert.rejects(prepareNativeBattleTemplate(b,b),/reviewed only/);
 const p={};await assert.rejects(writeNativeBattleTemplate(p,useMenuDonor(draftMenu('battle'),result),b,b));assert.deepEqual(p,{});
});
const fr=process.env.PB_MENU_FR, ee=process.env.PB_MENU_EE;
test('exact stock FireRed target adopts the real Emerald battle panel through buildRom',{skip:!fr||!ee},async()=>{
 const target=new Uint8Array(fs.readFileSync(fr)), donor=new Uint8Array(fs.readFileSync(ee)), old=findBattlePanel(target), actual=findBattlePanel(donor);
 const row=useMenuDonor(draftMenu('battle'),await inspectMenuDonor(donor));assert.ok((await battleTemplateCompatibility(target,donor)).ok);
 const saved={maps:[],assets:[],links:[]}, plan=await writeNativeBattleTemplate(saved,row,target,donor);
 assert.ok(Object.keys(plan.edit.tiles).length);assert.equal((await battleTemplateCompatibility(donor,target)).ok,true);
 const reader=await new GbaMaps(target).discover(),output=await buildRom(saved,reader,{sourceId:await digestBytes(target),renderMap(){assert.fail('No map changes');}});
 const reread=findBattlePanel(output.bytes);assert.deepEqual(reread.tiles,actual.tiles);assert.deepEqual(reread.palette,actual.palette);assert.deepEqual(reread.map,old.map);
 const spans=[...old.tileSites,...old.paletteSites].map(s=>[s,s+4]).concat(output.allocations.map(a=>[a.address,a.address+a.length]));
 for(let i=0;i<target.length;i++)if(output.bytes[i]!==target[i])assert.ok(spans.some(([a,b])=>i>=a&&i<b),'Unexpected change at '+i.toString(16));
 assert.equal(await digestBytes(target),plan.sourceSha);
 const wrong={...row,donor:{...row.donor,sha256:'0'.repeat(64)}};
 await assert.rejects(writeNativeBattleTemplate({},wrong,target,donor),/differs/);
});

test('verified exact party palette is independent of battle, preserves every other ROM span',{skip:!fr||!ee},async()=>{
 const {inspectPartyPalette,preparePartyPalette}=await import('../dist/menu-party-palette.js');
 const {decompressSmol}=await import('../dist/smol-sprites.js');
 const target=new Uint8Array(fs.readFileSync(fr)),donor=new Uint8Array(fs.readFileSync(ee));
 const a=await inspectPartyPalette(target),b=await inspectPartyPalette(donor);assert.equal(a.palette.length,176);
 const pack=newMenuStudio(),row=useMenuDonor(draftMenu('party'),await inspectMenuDonor(donor));pack.menus.party=row;assert.equal(row.nativePalette.length,176);validateMenuStudio(pack);
 const plan=await preparePartyPalette(target,donor,row.nativePalette);const saved={maps:[],assets:[],links:[],romEdits:{[plan.sourceSha]:{partyPalette:plan.edit}}};
 const reader=await new GbaMaps(target).discover(),output=await buildRom(saved,reader,{sourceId:plan.sourceSha,renderMap(){assert.fail('No map changes');}});
 const dest=new DataView(output.bytes.buffer,output.bytes.byteOffset).getUint32(a.site,true)-0x08000000;
 assert.equal(await digestBytes(decompressSmol(output.bytes,dest,352)),b.paletteSha);
 const spans=[[a.site,a.site+4],...output.allocations.map(z=>[z.address,z.address+z.length])];
 for(let i=0;i<target.length;i++)if(output.bytes[i]!==target[i])assert.ok(spans.some(([start,end])=>i>=start&&i<end));
 const spoof=target.slice();spoof[0x200]^=1;assert.equal(await inspectPartyPalette(spoof),null);
 await assert.rejects(preparePartyPalette(target,spoof,row.nativePalette),/exact reviewed/);
});

test('stock Emerald summary and Hoenn Dex palette changes compose with nature display without unrelated ROM changes',{skip:!ee},async()=>{
 const {inspectScreenPalettes,prepareScreenPalette}=await import('../dist/menu-screen-palette.js');
 const {decompressSmol}=await import('../dist/smol-sprites.js');
 const {decodeSpritePalette}=await import('../dist/native-sprites.js');
 const target=new Uint8Array(fs.readFileSync(ee)),sha=await digestBytes(target),screens=await inspectScreenPalettes(target);
 const summary=[...screens.summary.palette],dex=[...screens.dex.palette];summary[47]='#52639c';for(let n=0;n<6;n++)dex[n*16+10]='#dee6f7';
 const pack=newMenuStudio();for(const [family,colors] of [['summary',summary],['dex',dex]]){const row=useMenuDonor(draftMenu(family),await inspectMenuDonor(target));row.nativePalette=colors;pack.menus[family]=row;assert.ok((await prepareScreenPalette(family,target,target,colors)).edit);}
 validateMenuStudio(pack);
 const saved={maps:[],assets:[],links:[],romEdits:{[sha]:{summaryPalette:summary,dexPalette:dex,romConstants:{'nature-stat-colours':1}}}};
 const reader=await new GbaMaps(target).discover(),output=await buildRom(saved,reader,{sourceId:sha,renderMap(){assert.fail('No map changes');}});
 const ptr=new DataView(output.bytes.buffer,output.bytes.byteOffset).getUint32(screens.summary.sites[0][0],true)-0x08000000;
 const decode=b=>Array.from({length:b.length/32},(_,i)=>decodeSpritePalette(b.slice(i*32,(i+1)*32))).flat();
 assert.deepEqual(decode(decompressSmol(output.bytes,ptr,256)),summary);
 assert.deepEqual(decode(output.bytes.slice(screens.dex.address,screens.dex.address+192)),dex);
 assert.ok(output.romIntegrity.unchangedOutsideDeclaredWrites);
 const spoof=target.slice();spoof[0x200]^=1;assert.deepEqual(await inspectScreenPalettes(spoof),{});
 await assert.rejects(prepareScreenPalette('summary',target,spoof,summary),/matching stock Emerald/);
});
test('stock Emerald independently recolours both native gender Bag palettes',{skip:!ee},async()=>{
 const {inspectScreenPalettes,prepareScreenPalette}=await import('../dist/menu-screen-palette.js');
 const {decompressSmol}=await import('../dist/smol-sprites.js');
 const {decodeSpritePalette}=await import('../dist/native-sprites.js');
 const source=new Uint8Array(fs.readFileSync(ee)),sha=await digestBytes(source),p=(await inspectScreenPalettes(source)).bag,pal=[...p.palette];
 assert.equal(p.parts.length,2);assert.equal(pal.length,64);
 for(const i of [12,28,44,60])pal[i]='#52639c';for(const i of [13,29,45,61])pal[i]='#9cdea5';
 const row=useMenuDonor(draftMenu('bag'),await inspectMenuDonor(source));row.nativePalette=pal;validateMenuStudio({format:'pokebacon-menu-studio',version:1,menus:{bag:row}});
 const plan=await prepareScreenPalette('bag',source,source,pal),reader=await new GbaMaps(source).discover();
 const out=await buildRom({maps:[],assets:[],links:[],romEdits:{[sha]:{bagPalette:plan.edit}}},reader,{sourceId:sha,renderMap(){assert.fail('No map render');}});
 const colors=[];for(const part of p.parts){const ptr=new DataView(out.bytes.buffer,out.bytes.byteOffset).getUint32(part.sites[0][0],true)-0x08000000;const raw=decompressSmol(out.bytes,ptr,64);colors.push(...decodeSpritePalette(raw.slice(0,32)),...decodeSpritePalette(raw.slice(32)));}
 assert.deepEqual(colors,pal);assert.ok(out.romIntegrity.unchangedOutsideDeclaredWrites);assert.equal(out.allocations.length,2);
 const maleOnly=[...p.palette];maleOnly[12]='#52639c';
 const result=await buildRom({maps:[],assets:[],links:[],romEdits:{[sha]:{bagPalette:maleOnly}}},reader,{sourceId:sha,renderMap(){assert.fail('No map render');}});
 assert.equal(result.allocations.length,1);assert.equal(new DataView(result.bytes.buffer,result.bytes.byteOffset).getUint32(p.parts[1].sites[0][0],true),0x08000000+p.parts[1].address);
});

test('native stock start-menu template uses one safely bounded coordinate and preserves the target menu logic',{skip:!fr||!ee},async()=>{
 const {prepareStartMenuPosition,moveStartMenuDraft}=await import('../dist/menu-studio-model.js');
 const {findStartMenu}=await import('../dist/start-menu.js');
 const target=new Uint8Array(fs.readFileSync(fr)),donor=new Uint8Array(fs.readFileSync(ee)),sha=await digestBytes(target);
 const row=useMenuDonor(draftMenu('menu'),await inspectMenuDonor(donor));assert.ok(row.elements.find(e=>e.id==='main-window'));const moved=moveStartMenuDraft(row,2,1);assert.equal(moved.elements[0].x,16);
 const plan=await prepareStartMenuPosition(target,donor,row,2,1);const reader=await new GbaMaps(target).discover();
 const out=await buildRom({maps:[],assets:[],links:[],romEdits:{[sha]:{startMenu:{window:plan.window}}}},reader,{sourceId:sha,renderMap(){assert.fail('No map render');}});
 const old=findStartMenu(target),now=findStartMenu(out.bytes),changed=[];for(let i=0;i<target.length;i++)if(target[i]!==out.bytes[i])changed.push(i);
 assert.deepEqual(changed,[old.window.sites.left]);assert.equal(now.window.left,2);assert.equal(now.window.width,old.window.width);
 await assert.rejects(prepareStartMenuPosition(target,donor,row,2,2),/safe tile range/);
 await assert.rejects(prepareStartMenuPosition(target,donor,row,30,1),/safe tile range/);
});
