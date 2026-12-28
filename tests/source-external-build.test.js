import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {campaignBuildInputPath,campaignBuildInputFingerprint,reviewedCampaignExternalBuild} from '../dist/source-external-build.js';
const bytes=s=>new TextEncoder().encode(s);
test('external campaign review selects only native build input paths and refuses unreviewed fingerprints',()=>{
 const original=new Map([['Makefile',bytes('all:')],['tools/generator.c',bytes('example')],['libagbsyscall/Makefile',bytes('all:')],['include/constants/pikayellow_campaign.h',bytes('marker')],['data/maps/map.json',bytes('{}')]]);
 assert(campaignBuildInputPath('ld_script_modern.ld'));assert(!campaignBuildInputPath('studio/source-report.json'));
 const changed=new Map(original);changed.set('data/maps/map.json',bytes('{"x":1}'));assert.deepEqual(campaignBuildInputFingerprint(changed),campaignBuildInputFingerprint(original));
 changed.set('tools/generator.c',bytes('changed'));assert.notDeepEqual(campaignBuildInputFingerprint(changed),campaignBuildInputFingerprint(original));
 assert.equal(reviewedCampaignExternalBuild(original),false);
});
test('Python helper pins exact tools independently, only builds one fixed target, rejects wrong headers and injected make flags',()=>{
 const program=String.raw`
import os,runpy,sys,tempfile,pathlib
ns=runpy.run_path(sys.argv[1])
assert ns['campaign_build_command'](4)==['make','BUILD=pikayellow','CURATED_DEX=1','-j4']
try: ns['campaign_build_command']('injected'); raise AssertionError('unexpected command')
except ValueError: pass
with tempfile.TemporaryDirectory() as directory:
 root=pathlib.Path(directory)
 (root/'include/constants').mkdir(parents=True)
 (root/'include/constants/pikayellow_campaign.h').write_text('marker')
 (root/'Makefile').write_text('all:')
 report={'engine':'pokeemerald','customCampaignBuild':{'target':'pikayellow','curatedDex':True,'supportedInStudio':False,'command':['untrusted']}}
 def reject(report):
  try: ns['reviewed_campaign_build'](root,report);raise AssertionError('unexpected reviewed profile')
  except SystemExit: pass
 reject(report)
 # Synthetic profile override affects only this unit test namespace, never the exported helper.
 count,digest=ns['campaign_build_input_digest'](root)
 ns['reviewed_campaign_build'].__globals__['CAMPAIGN_BUILD_INPUT_COUNT']=count
 ns['reviewed_campaign_build'].__globals__['CAMPAIGN_BUILD_INPUT_SHA256']=digest
 ns['reviewed_campaign_build'](root,report)
 reject({'engine':'pokeemerald','customCampaignBuild':{'target':'hns','curatedDex':True,'supportedInStudio':False}})
 (root/'Makefile').write_text('changed')
 reject(report)
data=bytearray(192);data[0xA0:0xAC]=b'PIKA YELLOW\0';data[0xAC:0xB0]=b'BPYE';data[0xB0:0xB2]=b'01'
assert ns['valid_campaign_output'](data)
data[0xAC:0xB0]=b'BPEE';assert not ns['valid_campaign_output'](data)
os.environ['MAKEFLAGS']='--eval=unsafe'
os.environ['MAKEFILES']='foreign.mk'
os.environ['DEVKITARM']='/trusted/toolchain'
env=ns['campaign_build_environment']()
assert 'MAKEFLAGS' not in env and 'MAKEFILES' not in env and env['DEVKITARM']=='/trusted/toolchain'
`;
 const r=spawnSync('python3',['-c',program,fileURLToPath(new URL('../dist/native-source/build-source-project.py',import.meta.url))],{encoding:'utf8'});
 assert.equal(r.status,0,r.stderr||r.stdout);
});
