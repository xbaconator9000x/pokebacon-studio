import test from 'node:test';import assert from 'node:assert/strict';import {mkdtempSync,writeFileSync,readFileSync} from 'node:fs';import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';import {spawnSync} from 'node:child_process';
test('stats tracker appends one row per day and writes a summary',()=>{
 const dir=mkdtempSync(join(tmpdir(),'stats-')),stub=join(dir,'stub.mjs');
 writeFileSync(stub,`const j=o=>({ok:true,json:async()=>o});globalThis.fetch=async u=>{u=String(u);
 if(u.endsWith('/traffic/views'))return j({count:30,uniques:9,views:[]});if(u.endsWith('/traffic/clones'))return j({count:5,uniques:2});
 if(u.endsWith('referrers'))return j([{referrer:'reddit.com',count:7,uniques:4}]);
 if(u.includes('/releases'))return j([{tag_name:'v1',assets:[{name:'a.apk',download_count:11},{name:'a.sha',download_count:1}]}]);
 return j({stargazers_count:3,forks_count:1,subscribers_count:2,open_issues_count:4});};`);
 const run=()=>spawnSync(process.execPath,['--import',stub,resolve('scripts/track-stats.mjs')],{cwd:dir,env:{...process.env,GH_TOKEN:'x',TRAFFIC_TOKEN:'y',GITHUB_REPOSITORY:'o/r'},encoding:'utf8'});
 assert.equal(run().status,0);assert.equal(run().status,0);
 const rows=readFileSync(join(dir,'stats/history.csv'),'utf8').trim().split('\n');
 assert.equal(rows.length,2,'same day replaces the row');assert.ok(rows[1].includes(',11,12,v1,11,30,9,5,2,7'));
 assert.ok(readFileSync(join(dir,'stats/README.md'),'utf8').includes('reddit.com'));
});
