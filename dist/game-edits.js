import{NATIVE_WEIGHT_SOURCES,validateNativeWeights}from'./native-encounter-weights.js';
import{bagEditCount,validateBagEdits}from'./bag-art.js';
import{screenEditCount,validateScreenEdits}from'./bag-screen.js';
import{startMenuEditCount,validateStartMenuEdits}from'./start-menu.js';
import{trainerCardEditCount,validateTrainerCardEdits}from'./trainer-card.js';
import{optionsEditCount,validateOptionsEdits}from'./options-screen.js';
import{battleMenuEditCount,validateBattleMenuEdits}from'./battle-menu.js';
import{healthBoxEditCount,validateHealthBoxEdits}from'./health-boxes.js';
import{validateScreenPalette}from'./menu-screen-palette.js';
import{validatePartyPalette}from'./menu-party-palette.js';
import{battlePanelEditCount,validateBattlePanelEdits}from'./battle-panel.js';
export const editCount=e=>['species','moves','items','trainers','encounters'].reduce((n,k)=>n+Object.keys(e?.[k]||{}).length,0)+Object.keys(e?.trainerMoney||{}).length+Object.keys(e?.tmhm||{}).length+Object.keys(e?.tutors||{}).length+Object.keys(e?.romConstants||{}).length+(e?.dexOrder?.length?1:0)+(e?.sprites?.length||0)+(e?.forms?.length||0)+bagEditCount(e?.bag)+screenEditCount(e?.bagScreen)+startMenuEditCount(e?.startMenu)+trainerCardEditCount(e?.trainerCard)+optionsEditCount(e?.options)+battleMenuEditCount(e?.battleMenu)+healthBoxEditCount(e?.healthBoxes)+battlePanelEditCount(e?.battlePanel)+(e?.partyPalette?1:0)+(e?.summaryPalette?1:0)+(e?.dexPalette?1:0)+(e?.bagPalette?1:0);
export function editsFor(project,hash,create=false){if(create){project.romEdits??={};project.romEdits[hash]??={species:{},moves:{},items:{},trainers:{},encounters:{},sprites:[]};}return project.romEdits?.[hash];}

export const MOVE_RULE_TRIGGERS=['After a hit','After damage','At the end of the turn'];
export const MOVE_RULE_CONDITIONS=['Always','Target HP is below %','User HP is below %'];
export const MOVE_RULE_ACTIONS=['Lower target Speed by 1 stage','Raise user Attack by 1 stage','Poison the target','Paralyse the target'];
export const MAX_MOVE_RULES=8;
export function validateMoveRules(rules){
 if(!Array.isArray(rules)||rules.length>MAX_MOVE_RULES)throw Error('Use up to eight planned rules per move.');
 for(const r of rules){
  const index=(v,options)=>Number.isInteger(v)&&v>=0&&v<options.length;
  if(!r||Object.keys(r).some(k=>!['trigger','condition','action','percent'].includes(k))||!index(r.trigger,MOVE_RULE_TRIGGERS)||!index(r.condition,MOVE_RULE_CONDITIONS)||!index(r.action,MOVE_RULE_ACTIONS))throw Error('Choose a valid trigger, condition and effect for each planned rule.');
  if(r.condition===0?r.percent!==undefined:!Number.isInteger(r.percent)||r.percent<1||r.percent>100)throw Error('Enter a whole HP percentage from 1 to 100.');
 }
}
function validateMovePlans(plans){
 if(!plans||typeof plans!=='object'||Array.isArray(plans)||Object.keys(plans).length>4096)throw Error('Invalid planned move effects.');
 for(const [id,rules] of Object.entries(plans)){
  if(!/^[1-9][0-9]{0,3}$/.test(id))throw Error('A planned move needs a valid slot number.');
  validateMoveRules(rules);
 }
}
export function movePlanWarning(project,sourceId){
 const n=Object.values(editsFor(project,sourceId)?.movePlans||{}).reduce((count,rules)=>count+rules.length,0);
 return n?n+' planned move effect'+(n===1?' is':'s are')+' saved in the project only and will not be included in the ROM.':'';
}

export function validateGameEdits(project){if(project.romEdits===undefined)return;if(!project.romEdits||Array.isArray(project.romEdits)||Object.keys(project.romEdits).length>16)throw Error('The ROM edit collection is invalid.');if(JSON.stringify(project.romEdits).length>48e6)throw Error('This project has too much sprite/game data. Split it into smaller projects.');for(const[hash,e]of Object.entries(project.romEdits)){if(!/^[a-f0-9]{64}$/.test(hash)||!e||editCount(e)>4096)throw Error('ROM edits need a valid source digest.');if(e.movePlans!==undefined)validateMovePlans(e.movePlans);validateBagEdits(e.bag);validateScreenEdits(e.bagScreen);validateStartMenuEdits(e.startMenu);validateTrainerCardEdits(e.trainerCard);validateOptionsEdits(e.options);validateBattleMenuEdits(e.battleMenu);validateHealthBoxEdits(e.healthBoxes);validateBattlePanelEdits(e.battlePanel);validatePartyPalette(e.partyPalette);validateScreenPalette('summary',e.summaryPalette);validateScreenPalette('dex',e.dexPalette);validateScreenPalette('bag',e.bagPalette);for(const k of['species','moves','items','trainers','encounters'])if(e[k]!==undefined&&(!e[k]||Array.isArray(e[k])||typeof e[k]!=='object'))throw Error('A ROM data collection is invalid.');for(const[key,patch]of Object.entries(e.encounters||{}))for(const[kind,group]of Object.entries(patch||{}))if(group?.weights!==undefined){if(!NATIVE_WEIGHT_SOURCES.includes(hash)||!/^\d+\.\d+$/.test(key))throw Error('Custom encounter percentages require existing reviewed stock Emerald or FireRed US 1.0 tables.');validateNativeWeights(kind,group.weights);}if(e.trainerMoney!==undefined&&(!e.trainerMoney||Array.isArray(e.trainerMoney)||typeof e.trainerMoney!=='object'||Object.values(e.trainerMoney).some(v=>!Number.isInteger(v)||v<1||v>255)))throw Error('The trainer payout collection is invalid.');if(e.tmhm!==undefined&&(!e.tmhm||Array.isArray(e.tmhm)||typeof e.tmhm!=='object'||Object.values(e.tmhm).some(v=>!Array.isArray(v)||v.length!==58||v.some(x=>typeof x!=='boolean'))))throw Error('The TM/HM collection is invalid.');if(e.tutors!==undefined&&(!e.tutors||Array.isArray(e.tutors)||typeof e.tutors!=='object'||Object.values(e.tutors).some(v=>!Array.isArray(v)||(v.length!==30&&v.length!==15)||v.some(x=>typeof x!=='boolean'))))throw Error('The tutor collection is invalid.');if(e.romConstants!==undefined&&(!e.romConstants||Array.isArray(e.romConstants)||typeof e.romConstants!=='object'||Object.entries(e.romConstants).some(([k,v])=>!/^[a-z0-9-]{1,40}$/.test(k)||!Number.isInteger(v)||v<0||v>65535)))throw Error('The ROM constants collection is invalid.');if(e.dexOrder!==undefined&&(!Array.isArray(e.dexOrder)||e.dexOrder.length>411||new Set(e.dexOrder).size!==e.dexOrder.length||e.dexOrder.some(v=>!Number.isInteger(v)||v<1||v>411)))throw Error('The Pokédex order is invalid.');if(e.sprites!==undefined&&(!Array.isArray(e.sprites)||e.sprites.length>4096))throw Error('The sprite edit collection is invalid.');if(e.forms!==undefined&&(!Array.isArray(e.forms)||e.forms.length>256||e.forms.some(f=>!f||!Number.isInteger(f.slot)||f.slot<1||f.slot>8191||!Number.isInteger(f.parent)||f.parent<1||f.parent>8191||typeof f.groupId!=='string'||typeof f.name!=='string'||f.name.length>12)))throw Error('The native form collection is invalid.');for(const s of e.sprites||[]){if(!['mon','trainer','icon','overworld','npc','wardrobe','throw'].includes(s.kind)||!Number.isInteger(s.id)||s.id<0||s.id>8191||s.frame!==undefined&&(!Number.isInteger(s.frame)||s.frame<0||s.frame>63)||s.pixels!==undefined&&(!Array.isArray(s.pixels)||(s.pixels.length<64||s.pixels.length>16384||s.pixels.length%64!==0)||s.pixels.some(i=>!Number.isInteger(i)||i<0||i>15))||s.palette!==undefined&&(!Array.isArray(s.palette)||s.palette.length!==16||s.palette.some(c=>!/^#[a-f0-9]{6}$/i.test(c))))throw Error('A saved sprite edit is invalid.');}}}
