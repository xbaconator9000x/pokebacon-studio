import fs from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {REVIEWED_TOOL_SHA256} from '../dist/decomp-build/reviewed-native-tools.js';
const manifest=JSON.parse(fs.readFileSync('qa/source-manifest.json'));
assert.equal(manifest.package,'dev.shattered.mapstudio.next','Do not change the installed Android package ID; that would create a second app and orphan local projects.');
assert.equal(manifest.certificateSHA256,'1181de51b390457daaf04ea9c63108dc084da9597bef23bf2bc19090e1ae7add','Use the verified original release-signing certificate, not a preview or new key.');
assert.equal(JSON.parse(fs.readFileSync('package.json')).version,manifest.version);
const xml=fs.readFileSync('android/AndroidManifest.xml','utf8');
assert.ok(xml.includes(`package="${manifest.package}"`));
assert.ok(xml.includes(`android:versionName="${manifest.version}"`));
assert.ok(xml.includes(`android:versionCode="${manifest.versionCode}"`));
assert.ok(xml.includes(`android:authorities="${manifest.package}.files"`));
assert.ok(fs.readFileSync('dist/version-ui.js','utf8').includes(`newVersion='${manifest.version}'`));
assert.ok(fs.readFileSync('dist/sw.js','utf8').includes(`v${manifest.version}`));
assert.ok(fs.readFileSync('dist/index.html','utf8').includes(`STUDIO <span>${manifest.version}</span>`),'Visible build label must match APK version');
assert.ok(fs.readFileSync('dist/app.js','utf8').includes(`version:'${manifest.version}'`),'Diagnostic build identity must match APK version');
for(const [path,expected] of Object.entries(manifest.files)){
  assert.equal(createHash('sha256').update(fs.readFileSync(path)).digest('hex'),expected,path);
}
const reviewedPrefix='decomp-build/reviewed-native-toolchain/';
const all=fs.readdirSync('dist',{recursive:true}).filter(p=>fs.statSync('dist/'+p).isFile());
const staged=all.filter(p=>p.startsWith(reviewedPrefix)).map(p=>p.slice(reviewedPrefix.length)).sort();
if(staged.length||process.env.PB_REQUIRE_NATIVE_COMPILER==='1'){
 assert.deepEqual(staged,Object.keys(REVIEWED_TOOL_SHA256).sort(),'Reviewed compiler pack must include every pinned tool, with no extras.');
 for(const [p,sha] of Object.entries(REVIEWED_TOOL_SHA256))assert.equal(createHash('sha256').update(fs.readFileSync('dist/'+reviewedPrefix+p)).digest('hex'),sha,'Reviewed compiler '+p);
}
const deployed=all.filter(p=>!p.startsWith(reviewedPrefix)).map(p=>'dist/'+p).sort();
assert.deepEqual(deployed,Object.keys(manifest.files).sort(),'Update the manifest when deployed files change');
console.log(`PASS ${manifest.version}: ${deployed.length} deployed fingerprints, Android identity and version parity`);
