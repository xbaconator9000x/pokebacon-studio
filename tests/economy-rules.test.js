import test from 'node:test';import assert from 'node:assert/strict';
import {blackoutLoss,blackoutExamples,describeBlackout,parseBlackoutPercent,BADGE_MULTIPLIERS,sourceEconomyRows,sourceEconomyExamples,parseSourceEconomyPercent,queueSourceEconomy} from '../dist/economy-rules.js';
test('native, none and fixed rules match the verified native test values',()=>{
 assert.equal(3001-blackoutLoss(50,{wallet:3001,level:1,badges:0}),1501-1);
 assert.equal(3001-blackoutLoss(17,{wallet:3001,level:1,badges:0}),2490);
 assert.equal(blackoutLoss(0,{wallet:3001,level:9,badges:3}),0);
});
test('FireRed-style rule counts level, four times, badge amount, capped at the wallet',()=>{
 assert.deepEqual(BADGE_MULTIPLIERS,[2,4,6,9,12,16,20,25,30]);
 assert.equal(blackoutLoss(101,{wallet:3001,level:5,badges:0}),40);
 assert.equal(12345-blackoutLoss(101,{wallet:12345,level:60,badges:8}),5145);
 assert.equal(blackoutLoss(101,{wallet:10,level:100,badges:8}),10);
});
test('examples include zero-penalty and descriptions are plain',()=>{
 assert.ok(blackoutExamples(0).every(e=>e.loss===0&&e.left===e.wallet));
 assert.equal(blackoutExamples(101).length,3);
 assert.match(describeBlackout(25),/25%/);
});
test('invalid input explains what to fix',()=>{
 assert.equal(parseBlackoutPercent('25').value,25);
 for(const bad of['','abc','12.5','-3','101','1e2'])assert.equal(parseBlackoutPercent(bad).ok,false,bad);
 assert.match(parseBlackoutPercent('150').message,/more than 100/);
 assert.throws(()=>blackoutLoss(102,{wallet:1,level:1,badges:0}),/Choose/);
});

import fs from 'node:fs';
import {sourceGameplayOptions,applySourceGameplayOptions} from '../dist/source-gameplay-options.js';
import {HNS_WHITEOUT_ID} from '../dist/source-hns-economy.js';
const prize='src/battle_script_commands.c::POKEBACON_TRAINER_PRIZE_PERCENT';
test('reviewed source economy previews and invalid percentages',()=>{
 assert.equal(parseSourceEconomyPercent('500',500).value,500);
 for(const v of ['','501','1.5','1e2','-1','99999999999999999999'])assert.equal(parseSourceEconomyPercent(v,500).ok,false);
 assert.equal(sourceEconomyExamples({name:'POKEBACON_TRAINER_PRIZE_PERCENT'},200)[1].amount,1000);
 assert.equal(sourceEconomyExamples({name:'POKEBACON_HNS_WHITEOUT_PERCENT'},0).every(e=>e.loss===0),true);
 assert.equal(sourceEconomyExamples({name:'POKEBACON_HNS_WHITEOUT_PERCENT'},200)[2].loss,12345);
 assert.deepEqual(sourceEconomyRows([{id:prize,category:'Economy',locked:true}]),[]);
 assert.throws(()=>queueSourceEconomy(new Map(),{engine:'pokeemerald',features:{}},[],{[prize]:200}),/reviewed/);
});
test('exact real Heart & Soul source can edit both economy rules, re-read and restore byte-identical source',{skip:!process.env.PB_ECONOMY_SOURCE_DIR},()=>{
 const root=process.env.PB_ECONOMY_SOURCE_DIR,paths=['src/money.c','src/battle_script_commands.c','src/overworld.c','src/mom_savings.c','include/money.h','include/battle_message.h','include/config/battle.h','include/config/general.h','include/constants/flags.h','include/constants/pokemon.h','src/event_data.c'];
 const f=new Map(paths.map(p=>[p,new Uint8Array(fs.readFileSync(root+'/'+p))])),rows=sourceGameplayOptions(f,'pokeemerald'),settings={engine:'pokeemerald',features:{}};
 const e=sourceEconomyRows(rows),a=e.find(r=>r.id===prize),b=e.find(r=>r.id===HNS_WHITEOUT_ID);
 assert.equal(a.value,100);assert.equal(b.value,100);const q=queueSourceEconomy(f,settings,rows,{[prize]:200,[HNS_WHITEOUT_ID]:0});
 assert.deepEqual(settings.features,{});assert.equal(q[prize],200);assert.equal(q[HNS_WHITEOUT_ID],0);
 const out=applySourceGameplayOptions(f,'pokeemerald',q),p='src/battle_script_commands.c',text=new TextDecoder().decode(out.get(p));
 assert.match(text,/money = money \* 200 \/ 100;\n        AddMoney/);assert.match(text,/money = 0;\n        if \(!IsEnoughMoney/);assert.match(text,/u32 depositAmount = money \/ 4;/);
 for(const path of paths.filter(x=>x!==p))assert.deepEqual(out.get(path),f.get(path));
 const opened=sourceEconomyRows(sourceGameplayOptions(out,'pokeemerald'));assert.equal(opened.find(r=>r.id===prize).value,200);assert.equal(opened.find(r=>r.id===HNS_WHITEOUT_ID).value,0);
 const back=applySourceGameplayOptions(out,'pokeemerald',{[prize]:100,[HNS_WHITEOUT_ID]:100});assert.deepEqual(back.get(p),f.get(p));
 const drift=new Map(f),changed=new TextDecoder().decode(f.get(p)).replace('money / 4','money / 5');drift.set(p,new TextEncoder().encode(changed));assert.equal(sourceEconomyRows(sourceGameplayOptions(drift,'pokeemerald')).length,0);assert.throws(()=>applySourceGameplayOptions(drift,'pokeemerald',q),/implementation changed/);
});
