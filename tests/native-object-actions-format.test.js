import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeOriginalActionBlock,nativeOriginalActions,nativeGeneratedActionBlock,ownedNativeActionBlocks,normalizeNativeObjectActionStructure,ownedNativeActionTextLabels,validateNativeObjectActions} from '../dist/native-object-actions-format.js';
import {validateSourceNativeObjectActions} from '../dist/native-object-actions.js';
const label='PBMapMon_Example_5',original={kind:'crySeen',species:'SPECIES_CHARMANDER'};
const actions=[{type:'facePlayer'},{type:'seen',species:'SPECIES_CHARMANDER'},{type:'say',text:'Char!\\pHello.'},{type:'cry',species:'SPECIES_CHARMANDER'},{type:'wait',frames:30}];
test('native ordered interaction keeps each condition local and all locks balanced',()=>{
 const meta={version:1,label,original,actions},raw=nativeGeneratedActionBlock(meta);
 const seen=raw.indexOf('\tgoto_if_unset FLAG_SYS_POKEDEX_GET, '+label+'_PBAct02_Done');
 const done=raw.indexOf(label+'_PBAct02_Done::'),say=raw.indexOf('\tmsgbox '+label+'_PBAct03_Text, MSGBOX_DEFAULT'),cry=raw.indexOf('\tplaymoncry SPECIES_CHARMANDER, CRY_MODE_NORMAL'),wait=raw.indexOf('\twaitmoncry'),delay=raw.indexOf('\tdelay 30');
 assert(seen<done&&done<say&&say<cry&&cry<wait&&wait<delay);
 assert.equal((raw.match(/^\tlock$/gm)||[]).length,1);
 assert.equal((raw.match(/^\trelease$/gm)||[]).length,1);
 assert.deepEqual(ownedNativeActionBlocks(raw)[0].meta,meta);
 assert.equal(normalizeNativeObjectActionStructure('before\n'+raw+'after\n'),'before\n'+nativeOriginalActionBlock(label,original)+'after\n');
 assert.deepEqual([...ownedNativeActionTextLabels(raw)],[label+'_PBAct03_Text']);
 assert.deepEqual(nativeOriginalActions(original).map(a=>a.type),['facePlayer','cry','seen']);
});
test('literal NPC default originally faces player and shows an isolated message',()=>{
 const source={kind:'message',message:'OriginalText'};
 assert.deepEqual(nativeOriginalActions(source,'Hello.'),[{type:'facePlayer'},{type:'say',text:'Hello.'}]);
 assert.equal(nativeOriginalActionBlock('NPC',source),'NPC::\n\tmsgbox OriginalText, MSGBOX_NPC\n\tend\n\n');
});
test('unknown, noncanonical, shared marker and invalid text requests refuse',()=>{
 const raw=nativeGeneratedActionBlock({version:1,label,original,actions});
 assert.throws(()=>ownedNativeActionBlocks(raw.replace('\tdelay 30','\tdelay 99')),/changed outside/);
 assert.throws(()=>ownedNativeActionBlocks(raw+raw),/duplicated/);
 assert.throws(()=>ownedNativeActionBlocks(raw.replace('@ PB_NATIVE_ACTIONS_END','@ broken')),/missing/);
 for(const request of [[{type:'script',text:'end'}],[{type:'say',text:'Hello$'}],[{type:'wait',frames:301}],[{type:'cry',species:'SPECIES_NONE',bad:true}]])assert.throws(()=>validateNativeObjectActions(request));
});
test('portable native queue validates source identity and duplicate events',()=>{
 const row={map:'PalletTown_Frlg',index:5,identity:'{}',before:'a'.repeat(64),actions};
 validateSourceNativeObjectActions({sourceNativeObjectActions:[row]});
 assert.throws(()=>validateSourceNativeObjectActions({sourceNativeObjectActions:[row,row]}),/Duplicate/);
 assert.throws(()=>validateSourceNativeObjectActions({sourceNativeObjectActions:[{...row,before:'stale'}]}),/Invalid/);
});
