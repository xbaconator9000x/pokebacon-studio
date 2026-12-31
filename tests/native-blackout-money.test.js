import test from'node:test';import assert from'node:assert/strict';import fs from'node:fs';import{createHash}from'node:crypto';
import{findBlackoutMoney,blackoutMoneyWrites,BLACKOUT_MONEY_ID as id}from'../dist/native-blackout-money.js';
import{blackoutValueLabel,blackoutControl,validBlackoutField}from'../dist/blackout-control.js';
import{newProject,validateProject}from'../dist/model.js';
import{findRomConstants,romConstantWrites}from'../dist/rom-constants.js';
test('unknown ROM refuses blackout native writes; explicit modes preserve numeric project format',()=>{
 const rom=new Uint8Array(0x1000000).fill(255);rom.set([66,80,69,69],0xac);rom[0xbc]=0;
 assert.deepEqual(findBlackoutMoney(rom),[]);assert.throws(()=>blackoutMoneyWrites(rom,{[id]:101}),/verified/);
 const field=value=>({closest:()=>({querySelector:()=>({value})})});assert.equal(validBlackoutField(field('fixed'),101),false);assert.equal(validBlackoutField(field('formula'),101),true);assert.equal(validBlackoutField(field('fixed'),100),true);
 const labels=[0,50,17,101].map(blackoutValueLabel);assert.deepEqual(labels,['No loss','Native · half wallet','17% wallet','FireRed-style']);
 assert.match(blackoutControl(101,'id="x"'),/FireRed-style \(party level \+ badges\)/);assert.doesNotMatch(blackoutControl(50,'id="x"',100),/FireRed-style/);
 const p=newProject('Blackout'),hash='a9dec84dfe7f62ab2220bafaef7479da0929d066ece16a6885f6226db19085af';p.romEdits={[hash]:{species:{},moves:{},items:{},trainers:{},encounters:{},sprites:[],romConstants:{[id]:101}}};const q=validateProject(JSON.parse(JSON.stringify(p)),[]);assert.equal(q.romEdits[hash].romConstants[id],101);
});
test('exact local Emerald native adapter, mode recognition, payload corruption refusal and complete restore',{skip:!process.env.PB_BLACKOUT_EMERALD_ROM},()=>{
 const rom=new Uint8Array(fs.readFileSync(process.env.PB_BLACKOUT_EMERALD_ROM));assert.equal(createHash('sha256').update(rom).digest('hex'),'a9dec84dfe7f62ab2220bafaef7479da0929d066ece16a6885f6226db19085af');
 assert.equal(findRomConstants(rom).find(r=>r.id===id).value,50);
 for(const value of [0,1,17,99,100,101]){
  const q=rom.slice(),writes=romConstantWrites(rom,{[id]:value});assert.equal(writes.length,2);for(const w of writes)q.set(w.bytes,w.address);
  assert.equal(findBlackoutMoney(q)[0].value,value);
  const corrupt=q.slice();corrupt[writes[1].address+5]^=1;assert.deepEqual(findBlackoutMoney(corrupt),[]);
  for(const w of blackoutMoneyWrites(q,{[id]:50}))q.set(w.bytes,w.address);assert.deepEqual(q,rom);
 }
 assert.deepEqual(blackoutMoneyWrites(rom,{[id]:50}),[]);assert.throws(()=>blackoutMoneyWrites(rom,{[id]:102}),/choose/i);
});
