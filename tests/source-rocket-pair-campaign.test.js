import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import path from 'node:path';
import {makeZip} from '../dist/zip.js';
import {sourceText,sourceBytes} from '../dist/source-archive.js';
import {ROCKET_PAIR_STAGES,validateRocketPairSettings,importRocketPairActors,readInstalledRocketPairActors,inspectRocketPairCampaign,applyRocketPairCampaign} from '../dist/source-rocket-pair-campaign.js';
const S=process.env.PB_PAIR_SOURCE;
const mock=()=>({raw:Array(4608).fill(0x11),palette:Array(32).fill(0)});
const names=['Jessie','James','Meowth'];
const q=()=>({sourceRocketPairCampaign:{version:1,actors:Object.fromEntries(names.map(n=>[n,mock()])),levels:ROCKET_PAIR_STAGES.map(s=>s.levels.slice())}});
test('four single-trainer doubles lead with the two snake/gas Pokémon; Meowth is third',()=>{
 assert.deepEqual(ROCKET_PAIR_STAGES.map(s=>[s.species,s.levels]),[
  [['Ekans','Koffing','Meowth'],[16,16,16]], [['Arbok','Koffing','Meowth'],[25,26,25]],
  [['Arbok','Koffing','Meowth'],[29,30,29]], [['Arbok','Weezing','Meowth'],[42,43,42]]]);
});
test('trio import exact 9 frames and strict palette; incomplete/invalid levels refused',async()=>{
 const e=new TextEncoder,p='JASC-PAL\n0100\n16\n'+'0 0 0\n'.repeat(16);
 const input=names.flatMap(n=>[[n+'/source.4bpp',new Uint8Array(4608).fill(17)],[n+'/palette.pal',e.encode(p)]]);
 const a=await importRocketPairActors(new Uint8Array(await makeZip(input).arrayBuffer()));assert.deepEqual(Object.keys(a),names);
 assert.equal(a.Meowth.raw.length,4608);assert.equal(a.Meowth.palette.length,32);
 await assert.rejects(()=>importRocketPairActors(new Uint8Array()),/ZIP|zip|archive/);
 await assert.rejects(async()=>importRocketPairActors(new Uint8Array(await makeZip(input.slice(0,-2)).arrayBuffer())),/Meowth/);
 for(const mutate of [x=>delete x.actors.Meowth,x=>x.actors.Jessie.raw.pop(),x=>x.levels[0][0]=0,x=>x.levels[1].push(4),x=>x.actors.James.palette[1]=255]){const p=q();mutate(p.sourceRocketPairCampaign);assert.throws(()=>validateRocketPairSettings(p),/Pair campaign/);}
 const empty=new Map;assert.equal(applyRocketPairCampaign(empty,empty,'pokeemerald',{}),empty);assert.throws(()=>applyRocketPairCampaign(empty,empty,'pokeemerald',q()),/Attach/);
});
function readExact(){const f=new Map();const walk=(d,p='')=>{for(const e of readdirSync(d,{withFileTypes:true})){const k=p+e.name;if(e.isDirectory())walk(path.join(d,e.name),k+'/');else if(e.isFile())f.set(k,new Uint8Array(readFileSync(path.join(d,e.name))));}};walk(S);return f;}
test('actual installed source export: all four map gates, distinct shared trainer IDs, no loss or insufficient party victory; exported profile reopens', {skip:!S},async()=>{
 const f=readExact(),settings=q(),out=applyRocketPairCampaign(f,f,'pokeemerald',settings);
 assert.equal(inspectRocketPairCampaign(f,'pokeemerald').installed,false);
 assert.equal(inspectRocketPairCampaign(out,'pokeemerald').installed,true);
 assert.deepEqual(await readInstalledRocketPairActors(out),settings.sourceRocketPairCampaign.actors);
 const party=sourceText(out.get('src/data/trainers_pikayellow.party'));
 for(const stage of ROCKET_PAIR_STAGES){const row=party.split('=== '+stage.id+' ===\n')[1].split('\n=== ')[0];assert.match(row,/Double Battle: Yes/);assert.deepEqual([...row.matchAll(/^([A-Za-z]+)\nLevel: (\d+)$/gm)].map(m=>[m[1],+m[2]]),stage.species.map((n,i)=>[n,stage.levels[i]]));}
 for(const [i,map] of ['MtMoon_B2F_Frlg','RocketHideout_B4F_Frlg','PokemonTower_7F_Frlg','SilphCo_11F_Frlg'].entries()){
  const p='data/pikayellow/maps/'+map+'/scripts.inc',sc=sourceText(out.get(p));assert.match(sc,/special HasEnoughMonsForDoubleBattle/);assert.ok(sc.includes('trainerbattle_no_intro '+ROCKET_PAIR_STAGES[i].id));assert.ok(sc.includes('goto_if_not_defeated '+ROCKET_PAIR_STAGES[i].id));
  const j=JSON.parse(sourceText(out.get('data/maps/'+map+'/map.json')));assert.equal(j.object_events.filter(o=>o.graphics_id==='OBJ_EVENT_GFX_PB_MOON_MEOWTH').length,1);
 }
 const h=sourceText(out.get('data/pikayellow/maps/RocketHideout_B4F_Frlg/scripts.inc'));assert.ok(h.includes('settrainerflag TRAINER_PY_FRLG_TEAM_ROCKET_GRUNT_16'));assert.ok(h.includes('settrainerflag TRAINER_PY_FRLG_TEAM_ROCKET_GRUNT_17'));
 const broken=new Map(out),bad='data/pikayellow/maps/RocketHideout_B4F_Frlg/scripts.inc';broken.set(bad,sourceBytes(sourceText(out.get(bad)).replace('PBPairHideout_Text_defeat::','PBPairHideout_Text_wrong::')));assert.throws(()=>applyRocketPairCampaign(broken,broken,'pokeemerald',q()),/Unresolved scripted-pair label/);
 const re=q();re.sourceRocketPairCampaign.levels[0][2]=17;const round=applyRocketPairCampaign(out,out,'pokeemerald',re);assert.equal(inspectRocketPairCampaign(round,'pokeemerald').stages[0].levels[2],17);
 const altered=new Map(f),p='data/maps/MtMoon_B2F_Frlg/map.json';altered.set(p,sourceBytes(sourceText(f.get(p))+' '));assert.throws(()=>applyRocketPairCampaign(f,altered,'pokeemerald',settings),/queued map\/script/);
 assert.ok([...f].every(([p,b])=>p.includes('trainer')||!p.startsWith('data/pikayellow/maps/')||['MtMoon_B2F_Frlg','RocketHideout_B4F_Frlg','PokemonTower_7F_Frlg','SilphCo_11F_Frlg'].some(n=>p.includes(n))||out.get(p)===b));
});
