import test from 'node:test';
import assert from 'node:assert/strict';
import {COMMUNITY_MUGSHOT_SOURCE_INDEX as catalog} from '../dist/community-mugshot-catalog.js';
import {COMMUNITY_MUGSHOT_REFERENCES,COMMUNITY_MUGSHOT_COLLECTIONS,searchCommunityMugshots,makeMugshotTemplateCredit,validateMugshotTemplateCredit,mugshotTemplateCreditText,mugshotCreditSheet,appendCommunityMugshotCreditNotes,indexCommunityMugshotPixels,inspectCommunityMugshotPixels} from '../dist/community-mugshot-model.js';
import {newProject} from '../dist/model.js';
import {makeSpriteGroup,studioData,ensureOptionalCharacterMugshot,validateSpriteStudio,spriteViewPalette,quantColour} from '../dist/sprite-workbench.js';
test('source reference catalog has unique named identities and source-only links; unnamed collections never become templates',()=>{
 assert.equal(COMMUNITY_MUGSHOT_REFERENCES.length,96);assert.equal(catalog.entries.length,68);assert.equal(catalog.additionalNamedReferenceEntries.length,28);
 assert.equal(new Set(COMMUNITY_MUGSHOT_REFERENCES.map(r=>r.id)).size,96);assert.equal(new Set(COMMUNITY_MUGSHOT_REFERENCES.map(r=>r.name.toLowerCase())).size,96);
 assert.equal(new Set(catalog.entries.map(r=>r.originalImageUrl)).size,68);assert.equal(catalog.summary.bundledArtwork,0);assert.equal(catalog.summary.externallyVerifiedPixels,0);
 assert.equal(COMMUNITY_MUGSHOT_COLLECTIONS.length,3);assert.equal(COMMUNITY_MUGSHOT_COLLECTIONS[0].imageLinkCount,23);assert(COMMUNITY_MUGSHOT_REFERENCES.every(r=>r.bundle===false));
 for(const r of COMMUNITY_MUGSHOT_REFERENCES){assert(/^https:\/\/www\.pokecommunity\.com\//.test(r.sourceUrl));assert(!r.originalImageUrl||/^https:\/\/i\.imgur\.com\//.test(r.originalImageUrl));assert(r.credit&&r.permission&&r.availability);}
 assert.equal(searchCommunityMugshots('Brock').filter(r=>r.id==='brock').length,1);assert.equal(searchCommunityMugshots('','', 'image').length,68);assert.equal(searchCommunityMugshots('','', 'credit').length,28);
 assert.equal(searchCommunityMugshots('','1').length,15);
});
test('local mugshot index preserves every palette index used by other expressions and hidden layers; explicit transparency and limit',()=>{
 const rgba=new Uint8ClampedArray(4096*4);rgba.set([255,16,48,255],0);rgba.set([82,99,123,255],4);
 const g=makeSpriteGroup('Practice',{human:true}),palette=g.normal.slice(),layer=Array(4096).fill(0);layer[0]=1;layer[1]=2;
 const result=indexCommunityMugshotPixels(rgba,palette,[layer]);assert.equal(result.opaqueColours,2);assert.equal(result.pixels[1],2);assert.equal(result.palette[1],palette[1]);assert.equal(result.palette[2],palette[2]);assert.equal(result.palette[result.pixels[0]],quantColour('#ff1030'));assert.equal(result.transparent,4094);
 const all=Array(4096).fill(0);for(let i=1;i<16;i++)all[i]=i;assert.throws(()=>indexCommunityMugshotPixels(rgba,palette,[all]),/more than 15/);
 const many=new Uint8ClampedArray(4096*4);for(let i=0;i<16;i++)many.set([i*16,0,0,255],i*4);
 assert.throws(()=>indexCommunityMugshotPixels(many,palette),/1–15 opaque/);assert.equal(indexCommunityMugshotPixels(many,palette,[],'#000000').opaqueColours,15);
 rgba[3]=100;assert.throws(()=>inspectCommunityMugshotPixels(rgba),/semi-transparent/);assert.throws(()=>inspectCommunityMugshotPixels(new Uint8Array(1)),/64 × 64/);
});
test('source credit is canonical, unverified, expression-specific and persists in project JSON and attribution sheet',()=>{
 const project=newProject('Practice'),g=makeSpriteGroup('Practice',{human:true});studioData(project).groups.push(g);ensureOptionalCharacterMugshot(project,g.id);
 const credit=makeMugshotTemplateCredit('brock');assert.equal(credit.imageVerified,false);assert.equal(credit.localUserSelected,true);assert.match(credit.credit,/Lance32497/);assert.match(mugshotTemplateCreditText(credit),/did not verify/);
 assert.throws(()=>makeMugshotTemplateCredit('sniper-nick-alert-2013'),/named/);assert.throws(()=>validateMugshotTemplateCredit({...credit,credit:'Invented'}),/differs/);
 g.views.mugshot.templateCredits=[credit,null,null,null,null];g.views.mugshot.frames[0][0]=1;validateSpriteStudio(project);
 const cold=JSON.parse(JSON.stringify(project));validateSpriteStudio(cold);assert.deepEqual(cold.spriteStudio.groups[0].views.mugshot.templateCredits[0],credit);
 assert.match(mugshotCreditSheet(g),/Neutral\nBrock/);assert.match(mugshotCreditSheet(g),/Source credit/);const prior='Existing project credit.\n';const note=appendCommunityMugshotCreditNotes(project,prior);assert(note.startsWith(prior));assert.match(note,/Brock/);assert.equal(appendCommunityMugshotCreditNotes(project,note),note);g.views.mugshot.templateCredits=[credit];assert.throws(()=>validateSpriteStudio(project),/five expressions/);
});
import {importSourceEntries,prepareSourceExport} from '../dist/source-project.js';
import {sourceBytes,sourceText} from '../dist/source-archive.js';
test('source ZIP includes explicit credit note and does not duplicate an existing note on export',async()=>{
 const files=new Map([['Makefile',sourceBytes('ROM_NAME = pokefirered')],['src/main.c',sourceBytes('void main(void) {}')],['include/global.h',sourceBytes('')],['data/layouts/layouts.json',sourceBytes('{"layouts":[]}')],['include/config.h',sourceBytes('#define FEATURE_ONE 1\n')]]);
 const imported=await importSourceEntries(files,'Practice source'),project=newProject('Practice source'),g=makeSpriteGroup('Practice Guide',{human:true});studioData(project).groups.push(g);ensureOptionalCharacterMugshot(project,g.id);g.views.mugshot.templateCredits=[makeMugshotTemplateCredit('brock'),null,null,null,null];g.views.mugshot.frames[0][0]=1;
 const out=prepareSourceExport(imported.files,imported.settings,project),key='studio/mugshot-source-credits.txt';assert.match(sourceText(out.files.get(key)),/Source credit: Lance32497/);assert(!files.has(key));
 const again=await importSourceEntries(out.files,'Reopen');const repeated=prepareSourceExport(again.files,again.settings,project);assert.equal(sourceText(repeated.files.get(key)),sourceText(out.files.get(key)));
});
