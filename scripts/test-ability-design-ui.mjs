import {session,assert,newProject,validateProject} from './qa-harness.mjs';import {abilityMaker} from '../dist/ability-maker.js';
const s=await session({},true),{$,w}=s;globalThis.document=w.document;const project=newProject('Ability design');let submit;const api={project:()=>project,session:()=>null,esc:String,modal(t,h,fn){$('#dialogBody').innerHTML=h;$('#dialogBody').closest('dialog').showModal();submit=fn;},change:fn=>fn()};const ui=abilityMaker(api);await ui.open();$('#abilityMakerNew').click();assert.equal($('#makerAbilityNative').disabled,true);$('#makerAbilityTemplate').value='fluffy';$('#makerAbilityTemplate').onchange();$('#makerAbilityTemplateAppend').click();$('#makerAbilityName').value='Crystal Shell';$('#makerAbilityDescription').value='A reusable damage-rule design.';submit();assert.equal(project.abilityStudio.abilities.length,1);assert.equal(project.abilityStudio.abilities[0].rules.length,2);assert.equal(project.abilityStudio.abilities[0].native.enabled,false);validateProject(JSON.parse(JSON.stringify(project)),[]);
$('[data-ability-maker-edit]').click();$('#maValue0').value='NaN';assert.throws(()=>submit(),/Invalid ability rule/);assert.equal(project.abilityStudio.abilities[0].rules[0].value,50,'failed draft does not corrupt the saved ability');
// A saved native recipe must not crash or silently rebind when its ROM is absent.
const a=project.abilityStudio.abilities[0];a.native={enabled:true,id:390,name:'Shell',sourceHash:'a'.repeat(64),species:95,slot:0,originalAbility:1};await ui.open();$('[data-ability-maker-edit]').click();assert.equal($('#makerAbilityNative').disabled,false);assert.throws(()=>submit(),/matching verified ROM/);assert.equal(a.native.enabled,true);$('#makerAbilityNative').checked=false;submit();assert.equal(project.abilityStudio.abilities[0].native.enabled,false);validateProject(JSON.parse(JSON.stringify(project)),[]);
// The same editor flow supports editing several conditions without losing pending inputs.
await ui.open();$('[data-ability-maker-edit]').click();
$('#maValue0').value='45';$('[data-ma-copy="0"]').click();
assert.equal(w.document.activeElement.id,'maIf1');
assert.equal($('#maValue1').value,'45','the duplicate uses the edited value');
$('[data-ma-remove="2"]').click();$('#makerAbilityRuleAdd').click();
assert.equal(w.document.activeElement.id,'maIf2');
$('#maEffect2').value='stat_stage';$('#maEffect2').onchange();
assert.match($('#maStatus2').textContent,/Design only/);
submit();await ui.open();
$('[data-ability-maker-copy]').click();
assert.equal($('#makerAbilityNative').checked,false);
$('#maValue0').value='40';submit();await ui.open();
const [original,copy]=project.abilityStudio.abilities;
assert.equal(original.rules[0].value,45);
assert.equal(copy.rules[0].value,40);
assert.equal(copy.native.id,undefined);
assert.notEqual(copy.id,original.id);
assert.equal(copy.rules[2].effect,'stat_stage');
validateProject(JSON.parse(JSON.stringify(project)),[]);

// Selecting a template itself does not mutate the rules. Project rules are copied on demand.
$('#abilityMakerNew').click();
$('#makerAbilityRuleAdd').click();$('#maValue0').value='73';
const selector=$('#makerAbilityTemplate');
selector.value='rain_cycle';selector.onchange();
assert.equal($('#maValue0').value,'73');
assert.equal($('#maWhen1'),null);
$('#makerAbilityTemplateAppend').click();
assert.equal($('#maValue0').value,'73');
assert.equal($('#maWhen1').value,'switch_in');
assert.equal($('#maWhen2').value,'turn_end');
$('#makerAbilityName').value='Recipient';
selector.value='project-0';selector.onchange();$('#makerAbilityTemplateReplace').click();
assert.equal($('#makerAbilityName').value,'Recipient');
assert.equal($('#maValue0').value,'45');
assert.equal($('#maEffect2').value,'stat_stage');
assert.equal($('#makerAbilityNative').checked,false);
$('#maValue0').value='72';submit();await ui.open();
assert.equal(project.abilityStudio.abilities[0].rules[0].value,45);
assert.equal(project.abilityStudio.abilities[2].rules[0].value,72);
validateProject(JSON.parse(JSON.stringify(project)),[]);

const originalNative={enabled:true,id:390,species:95,slot:0,originalAbility:1,sourceHash:'a'.repeat(64)};
const packedProject=newProject('Shattered recipe starter');
packedProject.abilityStudio={version:1,abilities:[{id:'local-native-id',name:'Portable Shell',description:'Test recipe.',rules:[...project.abilityStudio.abilities[0].rules],native:originalNative}]};
let p2=packedProject,crossContext=null,packed,fileName;
const portableUI=abilityMaker({...api,project:()=>p2,session:()=>crossContext,game:()=>({context:async()=>crossContext}),save:async(blob,name)=>{packed=await blob.text();fileName=name;},error:m=>{throw Error(m);}});
await portableUI.open();await $('#abilityMakerExportPack').onclick();
assert.equal(fileName,'PokeBacon-Ability-Recipes.json');
assert.equal(JSON.parse(packed).abilities[0].native,undefined);
for(const [label,engine] of [['FireRed','frlg'],['LeafGreen','frlg'],['Emerald','emerald'],['Heart & Soul','emerald']]){
 p2=newProject(label);
 crossContext={reader:{engine,valid:()=>false},hash:'b'.repeat(64)};
 await portableUI.open();
 const file=$('#abilityMakerRecipeFile');
 Object.defineProperty(file,'files',{value:[{size:packed.length,text:async()=>packed}]});
 await file.onchange();
 assert.equal(p2.abilityStudio.abilities.length,1);
 const a=p2.abilityStudio.abilities[0];
 assert.notEqual(a.id,'local-native-id');
 assert.equal(a.native,undefined);
 assert.deepEqual(a.rules,packedProject.abilityStudio.abilities[0].rules);
 $('[data-ability-maker-edit]').click();
 assert.equal($('#makerAbilityNative').disabled,true);
 $('#maValue0').value='35';submit();await portableUI.open();
 assert.equal(p2.abilityStudio.abilities[0].rules[0].value,35);
 assert.equal(p2.abilityStudio.abilities[0].native?.enabled,false);
 validateProject(JSON.parse(JSON.stringify(p2)),[]);
}
assert.equal(packedProject.abilityStudio.abilities[0].native,originalNative);
await s.close();console.log('PASS Ability Maker templates, save/reopen and design pack transfer to four target fixtures.');
