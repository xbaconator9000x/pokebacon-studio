// Plain-language helpers for the Game rules → Economy screen. Presentation only:
// the verified native writers (native-blackout-money.js and the reviewed source
// adapters) stay the authority on what can actually be saved.
export const BLACKOUT_NATIVE=50,BLACKOUT_NONE=0,BLACKOUT_FORMULA=101;
export const BADGE_MULTIPLIERS=Object.freeze([2,4,6,9,12,16,20,25,30]);
export const BLACKOUT_EXAMPLES=Object.freeze([
 {wallet:3000,level:5,badges:0,label:'Just starting out'},
 {wallet:3000,level:30,badges:3,label:'Mid-game'},
 {wallet:12345,level:60,badges:8,label:'Late game'}
]);
// Money lost for one blackout under a saved rule value (50 native, 0 none, 1–100 fixed, 101 FireRed-style).
export function blackoutLoss(value,{wallet,level,badges}){
 if(!Number.isInteger(value)||value<0||value>101)throw Error('Choose Native, No money lost, a percentage from 0 to 100, or FireRed-style.');
 if(value===BLACKOUT_FORMULA){const b=Math.min(8,Math.max(0,badges|0));return Math.min(wallet,level*4*BADGE_MULTIPLIERS[b]);}
 // the remaining money rounds down, as in the stock game
 return wallet-Math.floor(wallet*(100-value)/100);
}
export function blackoutExamples(value){return BLACKOUT_EXAMPLES.map(e=>({...e,loss:blackoutLoss(value,e),left:e.wallet-blackoutLoss(value,e)}));}
export function describeBlackout(value){
 return value===BLACKOUT_FORMULA?'You lose your highest party level × 4 × a badge amount (2 with no badges, rising to 30 with all eight). You never lose more than you carry.'
  :value===BLACKOUT_NATIVE?'You lose half your money, as in the original game.'
  :value===BLACKOUT_NONE?'You keep all of your money.'
  :'You lose '+value+'% of your money. What is left rounds down.';
}
// Turns what someone typed into a saved value, or explains what to fix.
export function parseBlackoutPercent(text){
 const t=String(text??'').trim();
 if(!t)return{ok:false,message:'Enter a whole percentage from 0 to 100, for example 25.'};
 if(!/^\d+$/.test(t))return{ok:false,message:'Use a whole number from 0 to 100 with no decimals or symbols. You entered “'+t.slice(0,12)+'”.'};
 const n=Number(t);
 if(n>100)return{ok:false,message:n+' is more than 100%. Use 100 to lose all of your money, or choose FireRed-style.'};
 return{ok:true,value:n};
}

// Reviewed source choices share the same feature registry and export path as source builds.
import {featureProblems} from './source-features.js';
import {applySourceGameplayOptions,isSourceGameplayOption} from './source-gameplay-options.js';
export const sourceEconomyRows=rows=>(rows||[]).filter(r=>r.category==='Economy'&&!r.locked&&isSourceGameplayOption(r.id));
export function parseSourceEconomyPercent(text,max){
 if(max===100)return parseBlackoutPercent(text);
 const t=String(text??'').trim();if(!/^\d+$/.test(t)||!Number.isSafeInteger(Number(t))||Number(t)>max) return{ok:false,message:'Use a whole percentage from 0 to '+max+'.'};
 return{ok:true,value:Number(t)};
}
export function sourceEconomyExamples(row,value){
 if(row.blackoutMode)return blackoutExamples(value);
 if(row.name==='POKEBACON_TRAINER_PRIZE_PERCENT')return [100,500,10000].map(base=>({base,amount:value===100?base:Math.min(99999,Math.floor(base*value/100))}));
 return BLACKOUT_EXAMPLES.map(e=>{const loss=Math.min(e.wallet,Math.floor(e.level*4*BADGE_MULTIPLIERS[Math.min(8,e.badges)]*value/100),99999);return {...e,loss,left:e.wallet-loss};});
}
export function queueSourceEconomy(files,settings,rows,values){
 const economy=sourceEconomyRows(rows),next={...settings.features};
 for(const [id,v] of Object.entries(values)){
  const r=economy.find(r=>r.id===id);if(!r||!Number.isInteger(v)||v<r.min||v>r.max)throw Error('Choose a reviewed source economy rule and valid percentage.');
  if(v===r.value)delete next[id];else next[id]=v;
 }
 const issues=featureProblems(rows,next);if(issues.length)throw Error(issues.join('\n'));
 const changes=Object.fromEntries(Object.entries(next).filter(([id])=>economy.some(r=>r.id===id)));
 // Re-run the actual immutable writer now, including both fields that might use
 // the same native function. Export independently validates again.
 applySourceGameplayOptions(files,settings.engine,changes);
 return next;
}
