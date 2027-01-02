import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {pathToFileURL}from'node:url';
import {policyFixture,rewritePolicyQaModule}from'../scripts/synthetic-trainer-policy-source.mjs';
const fx=policyFixture(),dir=fs.mkdtempSync(path.join(os.tmpdir(),'pb-policy-test-'));for(const f of fs.readdirSync('dist'))if(f.endsWith('.js'))fs.writeFileSync(path.join(dir,f),rewritePolicyQaModule(f,fs.readFileSync(path.join('dist',f),'utf8'),fx));fs.writeFileSync(path.join(dir,'package.json'),'{"type":"module"}');
const model=await import(pathToFileURL(path.join(dir,'source-trainer-placement.js'))),policy=await import(pathToFileURL(path.join(dir,'source-trainer-policy.js'))),read=(f,p)=>new TextDecoder().decode(f.get(p));
const base={map:fx.map,class:'Hiker',name:'Practice',x:3,y:4,facing:'down',sight:1,members:[{species:'SPECIES_PRACTICEFOX',level:12}],intro:'Ready?',defeat:'Well done!',post:'Thanks!'};
test('native policy and AI preserve exact source metadata and old default',()=>{assert.equal(policy.sourceTrainerPolicySupported(fx.files,'pokeemerald'),true);assert.equal(policy.trainerAiMask(['smartMonChoices','randomizeSwitchin']),0x100020001n);assert.throws(()=>policy.trainerAiMask(['randomizeSwitchin']),/need smart/);assert.throws(()=>policy.trainerAiMask(['sequenceSwitching','smartSwitching']),/conflicts/);
 const legacy=model.queueSourceTrainerPlacement({},fx.files,'pokeemerald',base),old=model.applySourceTrainerPlacements(fx.files,fx.files,'pokeemerald',{sourceTrainerPlacements:legacy});assert.equal(old.get('src/battle_setup.c'),fx.files.get('src/battle_setup.c'));assert.equal(old.has('include/pb_authored_trainer_policy.h'),false);
 const e={...base,items:['ITEM_POTION'],ai:['tryFaint','smartMonChoices','randomizeSwitchin'],policy:{loss:'retry',lossText:'Try again!',basePrize:0,reward:'ITEM_RARE_CANDY'}};
 const q=model.queueSourceTrainerPlacement({},fx.files,'pokeemerald',e),out=model.applySourceTrainerPlacements(fx.files,fx.files,'pokeemerald',{sourceTrainerPlacements:q});
 assert.equal(policy.sourceTrainerPolicySupported(out,'pokeemerald'),true);assert.match(read(out,'include/pb_authored_trainer_policy.h'),/case 855: \*amount = 0/);assert.match(read(out,'src/data/trainers_pikayellow.h'),/AI_FLAG_RANDOMIZE_SWITCHIN/);assert.match(read(out,'src/data/trainers_pikayellow.h'),/\.items = \{ ITEM_POTION \}/);
 const script=read(out,'data/pikayellow/maps/'+fx.map+'/scripts.inc');assert.match(script,/trainerbattle_single TRAINER_PB_CUSTOM_855, PBTrainer855_Intro, PBTrainer855_Defeat, PBTrainer855_Result/);assert.match(script,/goto_if_ne VAR_RESULT, B_OUTCOME_WON, PBTrainer855_Loss/);assert.match(script,/checkitemspace ITEM_RARE_CANDY, 1/);assert.match(script,/goto_if_ne VAR_0x8007, TRUE, PBTrainer855_RewardFull\n\tsetflag FLAG_PB_TRAINER_REWARD_PAID_855/);
 const reattach=model.queueSourceTrainerPlacement({},out,'pokeemerald',{...e,x:5,policy:{loss:'complete',lossText:'Done!',basePrize:123,reward:null}});const out2=model.applySourceTrainerPlacements(out,out,'pokeemerald',{sourceTrainerPlacements:reattach});assert.match(read(out2,'include/pb_authored_trainer_policy.h'),/case 856: return PB_LOSS_COMPLETE/);assert.match(read(out2,'include/pb_authored_trainer_policy.h'),/case 855: return PB_LOSS_RETRY/);
});
test('missing/forged source and flag collisions fail closed; unsupported rewards refused',()=>{const e={...base,policy:{loss:'retry',lossText:'Try again!',basePrize:null,reward:'ITEM_RARE_CANDY'}},bad=new Map(fx.files);bad.set('src/battle_setup.c',new TextEncoder().encode('unreviewed'));assert.throws(()=>model.queueSourceTrainerPlacement({},bad,'pokeemerald',e),/profile|placement/i);
 const flag=new Map(fx.files);flag.set('data/other.inc',new TextEncoder().encode('\tsetflag 0xF50\n'));assert.throws(()=>model.queueSourceTrainerPlacement({},flag,'pokeemerald',e),/already referenced/);
 assert.throws(()=>model.queueSourceTrainerPlacement({},fx.files,'pokeemerald',{...e,policy:{...e.policy,reward:'ITEM_TEST_CHARM'}}),/Reward item/);
 assert.throws(()=>model.queueSourceTrainerPlacement({},fx.files,'pokeemerald',{...e,policy:{...e.policy,lossText:''}}),/Invalid loss/);
});

test('optional item conversation is native-only, success-gated, and round-trips without changing legacy defaults',()=>{
 const old={loss:'whiteout',lossText:'',basePrize:null,reward:'ITEM_RARE_CANDY'},before='You earned this!',after='Put it to good use!',e={...base,policy:{...old,rewardBefore:before,rewardAfter:after}};
 const q=model.queueSourceTrainerPlacement({},fx.files,'pokeemerald',e),portable=JSON.parse(JSON.stringify(q));
 assert.deepEqual(portable.entries[0].policy,e.policy);
 const out=model.applySourceTrainerPlacements(fx.files,fx.files,'pokeemerald',{sourceTrainerPlacements:portable});
 assert.equal(policy.sourceTrainerPolicySupported(out,'pokeemerald'),true);
 for(const sp of ['data/maps/'+fx.map+'/scripts.inc','data/pikayellow/maps/'+fx.map+'/scripts.inc']){
  const script=read(out,sp);
  assert.match(script,/goto_if_unset FLAG_PB_TRAINER_REWARD_EARNED_855, PBTrainer855_RegularPost\n\tgoto_if_set FLAG_PB_TRAINER_REWARD_PAID_855, PBTrainer855_RegularPost\n\tmsgbox PBTrainer855_RewardBefore, MSGBOX_AUTOCLOSE\n\tcheckitemspace ITEM_RARE_CANDY, 1\n\tgoto_if_eq VAR_RESULT, FALSE, PBTrainer855_RewardFull\n\tgiveitem ITEM_RARE_CANDY, 1\n\tgoto_if_ne VAR_0x8007, TRUE, PBTrainer855_RewardFull\n\tsetflag FLAG_PB_TRAINER_REWARD_PAID_855\n\tmsgbox PBTrainer855_RewardAfter, MSGBOX_AUTOCLOSE\n\tgoto PBTrainer855_RegularPost/);
  assert.match(script,/RewardBefore::\n\t.string "You earned this!\$"/);assert.match(script,/RewardAfter::\n\t.string "Put it to good use!\$"/);
  assert.equal([...script.matchAll(/msgbox PBTrainer855_RewardAfter,/g)].length,1);
  assert.match(script,/PBTrainer855_RewardFull::\n\tmsgbox PBTrainer855_RewardFullText, MSGBOX_AUTOCLOSE\n\treleaseall\n\tend/);
 }
 const q2=model.queueSourceTrainerPlacement({},out,'pokeemerald',{...base,x:5,policy:{...old,rewardAfter:'See you!'}}),out2=model.applySourceTrainerPlacements(out,out,'pokeemerald',{sourceTrainerPlacements:q2});
 assert.equal(policy.sourceTrainerPolicySupported(out2,'pokeemerald'),true);
 const sp='data/pikayellow/maps/'+fx.map+'/scripts.inc',scripts=read(out2,sp);
 assert.ok(scripts.startsWith(read(out,sp)));assert.doesNotMatch(scripts,/PBTrainer856_RewardBefore/);assert.match(scripts,/PBTrainer856_RewardAfter/);
 const legacy=model.queueSourceTrainerPlacement({},fx.files,'pokeemerald',{...base,policy:old}),legacyOut=model.applySourceTrainerPlacements(fx.files,fx.files,'pokeemerald',{sourceTrainerPlacements:legacy});
 assert.doesNotMatch(read(legacyOut,sp),/RewardBefore|RewardAfter/);
 assert.throws(()=>model.queueSourceTrainerPlacement({},fx.files,'pokeemerald',{...e,policy:{...old,reward:null,rewardBefore:before}}),/Optional reward dialogue/);
 assert.throws(()=>model.queueSourceTrainerPlacement({},fx.files,'pokeemerald',{...e,policy:{...old,rewardAfter:'a'.repeat(201)}}),/Optional reward dialogue/);
 assert.throws(()=>model.queueSourceTrainerPlacement({},fx.files,'pokeemerald',{...e,policy:{...old,rewardBefore:42}}),/Optional reward dialogue/);
 assert.throws(()=>model.queueSourceTrainerPlacement({},fx.files,'pokeemerald',{...e,battleMode:'double',members:[...base.members,...base.members]}),/standard native/);
});
