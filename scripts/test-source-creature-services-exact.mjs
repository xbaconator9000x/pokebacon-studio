// Optional native-source regression: CREATURE_QA_SOURCE is a private reviewed
// Yellow source directory; CREATURE_QA_STAGE writes only changed candidate files.
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import{inspectSourceCreatureServices,sourceCreatureServicesAvailable,queueSourceCreatureServices,applySourceCreatureServices,serviceDefaults}from'../dist/source-creature-services.js';
import{sourceMapView,sourceMapWalkingCatalogue,blockElevation,blockCollision,blockMetatile}from'../dist/decomp-project.js';
const root=process.env.CREATURE_QA_SOURCE;if(!root)throw Error('Provide the verified private CREATURE_QA_SOURCE directory.');
const files=new Map();
function scan(dir){for(const d of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,d.name),r=path.relative(root,p);if(d.isDirectory()){if(!/^(?:sound|build|\.git)(?:\/|$)/.test(r))scan(p);}else if(d.isFile()&&(/^(?:data\/|include\/|src\/|asm\/|constants\/|graphics\/|tools\/learnset_helpers\/|tools\/trainerproc\/)/.test(r)||['charmap.txt','trainer_rules.mk','Makefile','map_rules.mk'].includes(r))&&fs.statSync(p).size<5*1024*1024)files.set(r,fs.readFileSync(p));}}scan(root);
assert.ok(sourceCreatureServicesAvailable(files,'pokeemerald'));
const v=inspectSourceCreatureServices(files,'pokeemerald');assert.ok(v);console.log('Verified catalog',v.catalog.species.length,v.catalog.gfx.length,v.catalog.maps.size);assert.equal(v.catalog.slots.get('SPECIES_MAGNEZONE').get(2),'ABILITY_ANALYTIC');
const map=v.catalog.maps.has('PB_CeladonTradeHouse_Frlg')?'PB_CeladonTradeHouse_Frlg':'PalletTown_Frlg',view=sourceMapView(files,map),gfx=v.catalog.gfx.find(x=>x==='OBJ_EVENT_GFX_GENTLEMAN')||v.catalog.gfx[0],rules=sourceMapWalkingCatalogue(files,map),occupied=new Set(view.events.map(o=>o.x+','+o.y));
function ordinary(x,y){if(x<0||x>=view.width||y<0||y>=view.height)return false;const b=view.blocks[y*view.width+x];return blockCollision(b)===0&&blockElevation(b)===3&&rules.get(blockMetatile(b))?.behavior===0&&!occupied.has(x+','+y);}
function clear(x,y){const r=rules.get(blockMetatile(view.blocks[y*view.width+x]));if(!r)return false;if(r.layer===1)return true;if(![0,2].includes(r.layer))return false;const a=String(r.art??'').split(',').map(Number);return a.length===16&&[8,10,12,14].every(i=>((a[i]|a[i+1]<<8)&1023)===0);}
const points=[];for(let y=1;y<view.height-1;y++)for(let x=1;x<view.width-1;x++)if(ordinary(x,y)&&clear(x,y)&&clear(x,y-1)&&ordinary(x,y+1)&&points.every(p=>Math.abs(p.x-x)+Math.abs(p.y-y)>2)){points.push({x,y});if(points.length===3)break;} 
assert.ok(points.length>=3,'Need three safe QA points.');
let plans=['tradeback','gift','trade'].map((kind,i)=>({slot:i,kind,name:'QA '+kind,map,...points[i],gfx,facing:'down',once:kind!=='tradeback',fee:kind==='tradeback'?500:0,dialogue:serviceDefaults(kind)}));
plans[1].member={species:'SPECIES_MAGNEZONE',level:43,item:'ITEM_MAGNET',nature:'NATURE_MODEST',ability:2,ivs:[31,0,31,31,31,31],evs:[252,0,0,252,4,0],moves:['MOVE_THUNDERBOLT','MOVE_FLASH_CANNON']};
Object.assign(plans[2],{requested:'SPECIES_RATTATA',member:{species:'SPECIES_PIKACHU',nature:'NATURE_MODEST',ability:0},nickname:'PIKA',otName:'TEST',otGender:'MALE'});
const q=queueSourceCreatureServices(files,'pokeemerald',plans),out=applySourceCreatureServices(files,files,'pokeemerald',{sourceCreatureServices:q});assert.equal(inspectSourceCreatureServices(out,'pokeemerald').entries.length,3);
const changed=[...out].filter(([p,b])=>!files.has(p)||!Buffer.from(b).equals(Buffer.from(files.get(p))));console.log('Verified immutable source changes',changed.map(([p])=>p));const dest=process.env.CREATURE_QA_STAGE;if(dest){fs.mkdirSync(dest,{recursive:true});for(const [p,b]of changed){const target=path.join(dest,p);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,b);}fs.writeFileSync(path.join(dest,'plans.json'),JSON.stringify(q.entries,null,2));}
console.log('PASS reviewed actual source gift, native trade and same-creature evolution service plans',map,points.slice(0,3));
