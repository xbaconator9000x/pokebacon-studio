import test from 'node:test';
import assert from 'node:assert/strict';
import {versionParts,compareVersions,selectRelease,fetchLatest,releaseIndex} from '../dist/update-check.js';
const make=(tag='v4.78.0')=>({tag_name:tag,draft:false,prerelease:false,html_url:releaseIndex+'/tag/'+tag,body:'New features <img src=x onerror=alert(1)>',assets:[{name:'PokeBacon_Studio_'+tag+'.apk',state:'uploaded',size:23000000,browser_download_url:releaseIndex+'/download/'+tag+'/PokeBacon_Studio_'+tag+'.apk'}]});
test('numeric semantic versions and invalid labels',()=>{
assert.equal(compareVersions('v4.100.0','4.99.9'),1);
assert.equal(compareVersions('4.77.0','v4.77.0'),0);
assert.equal(compareVersions('4.76.99','4.77.0'),-1);
for(const t of ['4.77','4.77.0-beta','v04.77.0','4.77.0+build','../4.77.0','4.77.0\n','4.77.000','9007199254740999.0.0'])assert.equal(versionParts(t),null,t);
});
test('precise stable asset and exact owner path',()=>{
const r=selectRelease(make(),'4.77.0');assert.equal(r.newer,true);assert.equal(r.asset.name,'PokeBacon_Studio_v4.78.0.apk');assert.match(r.notes,/<img/);
assert.equal(selectRelease(make('v4.77.0'),'4.77.0').newer,false);
for(const x of [{draft:true},{prerelease:true},{tag_name:'v4.78.0-beta'},{html_url:'https://evil.example/'},{html_url:releaseIndex+'/tag/v4.77.0'}])assert.throws(()=>selectRelease({...make(),...x},'4.77.0'));
for(const a of [{browser_download_url:'https://evil.example/file.apk'},{name:'Other.apk'},{state:'new'},{size:0},{size:Infinity},{size:1024**3+1}]){
 const j=make();Object.assign(j.assets[0],a);assert.equal(selectRelease(j,'4.77.0').asset,null);
}
const j=make();j.assets.push({...j.assets[0]});assert.equal(selectRelease(j,'4.77.0').asset,null);
});
test('only official public endpoint, mocked successful and failing requests',async()=>{
const r=await fetchLatest('4.77.0',{fetcher:async(url,opts)=>{assert.equal(url,'https://api.github.com/repos/xbaconator9000x/pokebacon-studio/releases/latest');assert.equal(opts.redirect,'error');return {ok:true,json:async()=>make()}}});assert.equal(r.version,'4.78.0');
await assert.rejects(fetchLatest('4.77.0',{fetcher:async()=>({ok:false,status:403})}),/403/);
await assert.rejects(fetchLatest('4.77.0',{fetcher:async()=>{throw Error('offline')}}),/offline/);
});
