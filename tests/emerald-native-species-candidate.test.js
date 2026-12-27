import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {compileEmeraldSpeciesCandidate,EMERALD_SPECIES_PIN,PROFILE_FILES} from '../dist/emerald-native-species-profile.candidate.js';
test('native candidate refuses all unknown or incomplete source profiles',()=>{
 assert.equal(EMERALD_SPECIES_PIN,'79dd436920845ebc145577649de624f65298c209');
 assert.equal(Object.keys(PROFILE_FILES).length,33);
 assert.throws(()=>compileEmeraldSpeciesCandidate(new Map(),{}),/Reviewed Emerald source differs/);
});
test('reviewed source package roundtrip, compiler output, malformed data and drift', {skip:!process.env.PB_NATIVE_SPECIES_SOURCE},()=>{
 const out=execFileSync(process.execPath,['tools/species-native/fixture.mjs',process.env.PB_NATIVE_SPECIES_SOURCE,'--dry-run','--self-test'],{encoding:'utf8'});
 assert.match(out,/PASS candidate \+ 8 malformed packages \+ 33 per-file drift cases/);
 assert.match(out,/"slot":1573/);assert.match(out,/"dex":1027/);
});

test('full reviewed source workshop export matches native compiler bytes', {skip:!process.env.PB_NATIVE_SPECIES_FULL_SOURCE},()=>{
 const out=execFileSync(process.execPath,['tools/species-native/fixture.mjs',process.env.PB_NATIVE_SPECIES_FULL_SOURCE,'--dry-run','--source-export'],{encoding:'utf8',timeout:180000});
 assert.match(out,/PASS full source import 30216 files/);
});

test('portable Pokémon embed and allocate a generic authored custom ability across native slots',{skip:!process.env.PB_NATIVE_SPECIES_FULL_SOURCE},()=>{
 const out=execFileSync(process.execPath,['tools/species-native/fixture.mjs',process.env.PB_NATIVE_SPECIES_FULL_SOURCE,'--dry-run','--portable-ability'],{encoding:'utf8',timeout:30000});
 assert.match(out,/PASS portable ability stable key\/JSON reopen/);
});

test('ordinary sprite group promotion compiles identical reviewed native species output', {skip:!process.env.PB_NATIVE_SPECIES_SOURCE},()=>{
 const out=execFileSync(process.execPath,['tools/species-native/fixture.mjs',process.env.PB_NATIVE_SPECIES_SOURCE,'--dry-run','--group-promotion'],{encoding:'utf8'});
 assert.match(out,/PASS group-first promotion.*exact native source compiler output byte-identical to direct import/);
});

test('guided workshop uses exact source compiler and rejects unsupported drop/form intent',{skip:!process.env.PB_NATIVE_SPECIES_SOURCE},()=>{
 const out=execFileSync(process.execPath,['tools/species-native/fixture.mjs',process.env.PB_NATIVE_SPECIES_SOURCE,'--dry-run','--guided-workshop'],{encoding:'utf8'});
 assert.match(out,/PASS workshop completion, identical native outputs, explicit item-drop refusal and matching held-item criterion/);
});
