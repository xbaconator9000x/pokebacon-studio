// Portable scene-availability design. It never alters game flags.
// Native interaction/export must separately bind each condition to a reviewed
// source writer and use the real trainer victory flag for completion.
import {evaluateProgressionCondition} from './progression-access.js';
const check=(v,m)=>{if(!v)throw Error('Encounter window: '+m);};
export const emptyEncounterWindow=()=>({version:1,opens:[],closes:[]});
export function validateEncounterWindow(window,progression){
 check(window&&window.version===1&&Object.keys(window).length===3,'invalid window');
 const ids=new Set((progression?.conditions||[]).map(c=>c.id));
 for(const key of ['opens','closes']){
  const items=window[key];
  check(Array.isArray(items)&&items.length<=16&&new Set(items).size===items.length&&items.every(x=>ids.has(x)),'choose named progression conditions');
 }
 check(!window.opens.some(id=>window.closes.includes(id)),'an opening and closing condition cannot be the same');
 return window;
}
export function evaluateEncounterWindow(window,progression,values,completed){
 validateEncounterWindow(window,progression);
 // Unknown source or completion data cannot trigger a native encounter.
 if(completed===true)return 'completed';
 const outcome=id=>evaluateProgressionCondition(progression.conditions.find(c=>c.id===id),values);
 const closed=window.closes.map(outcome),opened=window.opens.map(outcome);
 if(closed.includes('met'))return 'expired';
 if(opened.includes('blocked'))return 'locked';
 if(completed!==false||[...closed,...opened].includes('unknown'))return 'unknown';
 return 'available';
}
