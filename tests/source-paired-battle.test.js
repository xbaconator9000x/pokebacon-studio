import test from 'node:test';
import assert from 'node:assert/strict';
import {validatePairedBattleSettings,importPairActors,importPairPortrait,applyPairedBattle,inspectPairedBattle,pairPreview,PAIR_TEAM,PAIR_DIALOGUE} from '../dist/source-paired-battle.js';
import {makeZip} from '../dist/zip.js';
const actor=()=>({raw:Array(4608).fill(0x11),palette:Array(32).fill(0)});
const portrait=()=>({raw:Array(2048).fill(0x01),palette:Array(32).fill(0)});
const s=()=>({sourcePairedBattle:{version:1,actors:{Jessie:actor(),James:actor()},portrait:portrait(),dialogue:Object.fromEntries(PAIR_DIALOGUE.map(([k])=>[k,'Test']))}});
test('reviewed single trainer team is fixed',()=>assert.deepEqual(PAIR_TEAM,[['Ekans',14],['Meowth',14],['Koffing',14]]));
test('unset scene does not modify unrelated projects',()=>{let f=new Map;assert.equal(applyPairedBattle(f,f,'pokefirered',{}),f);assert.equal(inspectPairedBattle(f,'pokeemerald'),null)});
test('malformed state rejects missing actors, oversized data and invalid palette',()=>{assert.doesNotThrow(()=>validatePairedBattleSettings(s()));for(const corrupt of [q=>delete q.actors.James,q=>q.portrait.raw.push(0),q=>q.actors.James.palette[1]=255,q=>q.dialogue.jessie='',q=>q.unknown=true]){let o=s();corrupt(o.sourcePairedBattle);assert.throws(()=>validatePairedBattleSettings(o),/Incomplete/)}});
test('unsupported source and missing exact reservation fail closed',()=>{let f=new Map;assert.throws(()=>applyPairedBattle(f,f,'pokefirered',s()),/reviewed/);assert.throws(()=>applyPairedBattle(f,f,'pokeemerald',s()),/Missing/)});
test('actor sheets require both exact sizes and native palette format',async()=>{const p='JASC-PAL\n0100\n16\n'+('0 0 0\n'.repeat(16));const e=new TextEncoder;const entries=['Jessie','James'].flatMap(n=>[[n+'/'+n+'_source_9frames_32x32.4bpp',new Uint8Array(4608).fill(17)],[n+'/'+n+'_palette.pal',e.encode(p)]]);const z=makeZip(entries);let a=await importPairActors(new Uint8Array(await z.arrayBuffer()));assert.equal(a.Jessie.raw.length,4608);assert.equal(a.James.palette.length,32);await assert.rejects(async()=>importPairActors(new Uint8Array(await makeZip(entries.slice(0,2)).arrayBuffer())),/Expected/);});
test('indexed native portrait round-trips transparent index zero',async()=>{const x=portrait();x.palette[2]=31;const png=pairPreview(x,64,64);const result=await importPairPortrait(png);assert.deepEqual(result,x);await assert.rejects(()=>importPairPortrait(pairPreview(actor(),32,32,9)),/64/);});

import {sourceToolGroups} from '../dist/source-tool-navigation.js';
test('pair tool is discoverable in maps & encounters only when profile enables it',()=>{const row=sourceToolGroups([['sourcePairedBattle','Scripted pair battle']],[]);assert.equal(row.length,1);assert.equal(row[0].title,'Maps & encounters');assert.equal(row[0].items[0].id,'sourcePairedBattle');assert.deepEqual(sourceToolGroups([],[],'pair'),[]);});

import {readFileSync} from 'node:fs';
test('paired battle tools and all practice screenshots are cached offline',()=>{const sw=readFileSync(new URL('../dist/sw.js',import.meta.url),'utf8');for(const file of ['source-paired-battle.js','source-paired-battle-ui.js','manual-img/pair-practice-01-setup.png','manual-img/pair-practice-02-art.png','manual-img/pair-practice-03-dialogue.png','manual-img/pair-practice-04-review.png'])assert.ok(sw.includes(`'./${file}'`),file)});
