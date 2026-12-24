/* Private fixture verification. Supply paths to each of the five owner-held
 * stock ROMs as arguments; no ROM or artwork is shipped in the repository. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { findBadgeArt, matchingBadgeRecess, installBadgeArt } from '../dist/trainer-badges.js';
import { RomOutput } from '../dist/rom-writer.js';
import { installTrainerCard } from '../dist/trainer-card.js';
const games=new Set(['Emerald','FireRed','LeafGreen','Ruby','Sapphire']);
assert.equal(process.argv.length,7,'Supply five stock GBA ROM paths');
for(const file of process.argv.slice(2)){
 const source=new Uint8Array(readFileSync(file)),art=findBadgeArt(source);
 assert.ok(art&&games.delete(art.game));assert.equal(art.recesses.length,8);
 const frame=art.frames[0].map((v,i)=>i<96?0:v===3?5:v),edit={frames:{0:frame},colours:{5:'#00ff00'}};
 edit.recesses={0:matchingBadgeRecess(art,edit,0)};
 const output=new RomOutput(source);installTrainerCard(output,source,{badges:edit});
 const result=findBadgeArt(output.bytes);assert.deepEqual(result.frames[0],frame);assert.deepEqual(result.recesses[0],edit.recesses[0]);
 assert.deepEqual(result.frames.slice(1),art.frames.slice(1));assert.deepEqual(result.recesses.slice(1),art.recesses.slice(1));assert.deepEqual(result.recessColours,art.recessColours);
 assert.equal(result.colours[5],'#00ff00');assert.equal(result.colours[0],art.colours[0]);
 const changedRanges=output.writes.map(w=>[w.address,w.address+w.length]);for(let i=0;i<source.length;i++)if(source[i]!==output.bytes[i])assert.ok(changedRanges.some(([a,b])=>a<=i&&i<b));
 const collision=new RomOutput(source);collision.int(art.profile.refs[2],0x08000100);assert.throws(()=>installBadgeArt(collision,source,edit),/Another ROM edit/);
 console.log(art.game,createHash('sha256').update(source).digest('hex'),'PASS native earned badge+recess export/reimport and isolated ranges');
}
assert.equal(games.size,0);
