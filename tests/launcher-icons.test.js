import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read=name=>fs.readFileSync(new URL('../'+name,import.meta.url));
const text=name=>read(name).toString();
function pngSize(file, size){
 const b=read(file);assert.equal(b.subarray(0,8).toString('hex'),'89504e470d0a1a0a',file);
 assert.equal(b.toString('ascii',12,16),'IHDR');assert.equal(b.readUInt32BE(16),size,file);assert.equal(b.readUInt32BE(20),size,file);
}
test('launcher artwork uses independent web icon purposes and cached favicon/home icons',()=>{
 const m=JSON.parse(text('dist/manifest.webmanifest'));assert.equal(m.id,'./');assert.equal(m.name,'PokéBacon Studio');
 assert.deepEqual(m.icons.map(({src,purpose,sizes})=>[src,purpose,sizes]),[
  ['assets/icon-192.png','any','192x192'],['assets/icon-512.png','any','512x512'],['assets/icon-512-maskable.png','maskable','512x512']
 ]);
 for(const [file,size] of [['icon-192.png',192],['icon-512.png',512],['icon-512-maskable.png',512],['icon-32.png',32],['icon-180.png',180]]){
  pngSize('dist/assets/'+file,size);
  assert.ok(text('dist/sw.js').includes("'./assets/"+file+"'"),'offline cache '+file);
 }
 assert.match(text('dist/index.html'),/sizes="32x32" href="assets\/icon-32.png"/);
 assert.match(text('dist/index.html'),/sizes="180x180" href="assets\/icon-180.png"/);
});
test('Android launcher densities and adaptive foreground/background declared without package changes',()=>{
 const manifest=text('android/AndroidManifest.xml');assert.match(manifest,/package="dev\.shattered\.mapstudio\.next"/);
 assert.match(manifest,/android:icon="@mipmap\/ic_launcher"/);assert.match(manifest,/android:roundIcon="@mipmap\/ic_launcher_round"/);
 for(const [density,size] of [['mdpi',48],['hdpi',72],['xhdpi',96],['xxhdpi',144],['xxxhdpi',192]]){
  pngSize('android/res/mipmap-'+density+'/ic_launcher.png',size);
  pngSize('android/res/mipmap-'+density+'/ic_launcher_round.png',size);
 }
 for(const name of ['ic_launcher.xml','ic_launcher_round.xml']){
  const xml=text('android/res/mipmap-anydpi-v26/'+name);
  assert.match(xml,/<adaptive-icon/);assert.match(xml,/android:drawable="@drawable\/ic_launcher_background"/);assert.match(xml,/android:drawable="@drawable\/ic_launcher_foreground"/);
 }
 pngSize('android/res/drawable-nodpi/ic_launcher_foreground.png',512);
 pngSize('android/res/drawable-nodpi/ic_launcher_background.png',512);
 assert.ok(text('development/branding/Pokebacon-Studio.svg').includes('viewBox="0 0 512 512"'));
 assert.ok(text('development/branding/Pokebacon-Studio-foreground.svg').includes('viewBox="0 0 512 512"'));
});
