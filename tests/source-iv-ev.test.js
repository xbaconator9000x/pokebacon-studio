import test from 'node:test';
import assert from 'node:assert/strict';
import {sourceBytes as bytes,sourceText as text} from '../dist/source-archive.js';
import {scanFeatures,applyFeatures} from '../dist/source-features.js';
import {importSourceEntries,prepareSourceExport} from '../dist/source-project.js';
const path='include/config/summary_screen.h',id=path+'::POKEBACON_IV_EV_SUMMARY';
const toggled=['P_SUMMARY_SCREEN_IV_EV_INFO','P_SUMMARY_SCREEN_IV_EV_VALUES','P_SUMMARY_SCREEN_IV_EV_TILESET'];
const header=[
 '#ifndef GUARD_CONFIG_SUMMARY_SCREEN_H','#define GUARD_CONFIG_SUMMARY_SCREEN_H',
 '#define P_SUMMARY_SCREEN_NATURE_COLORS TRUE // untouched',
 ...toggled.map(n=>'#define '+n+'   FALSE // preserve this comment'),
 '#define P_SUMMARY_SCREEN_IV_EV_BOX_ONLY FALSE',
 '#define P_SUMMARY_SCREEN_IV_ONLY FALSE','#define P_SUMMARY_SCREEN_EV_ONLY FALSE',
 '#define P_FLAG_SUMMARY_SCREEN_IV_EV_INFO 0',
 '#endif // GUARD_CONFIG_SUMMARY_SCREEN_H','',
].join('\n');
function fixture(h=header){
 return new Map(Object.entries({
  'Makefile':'GAME_VERSION ?= EMERALD\nBUILD_NAME ?= emerald\n',
  'src/main.c':'void main(void){}','include/global.h':'','data/layouts/layouts.json':'{"layouts":[]}',
  'include/config/battle.h':'#define B_PHYSICAL_SPECIAL_SPLIT GEN_LATEST\n',
  [path]:h,
  'src/pokemon_summary_screen.c':[
   'ShowMonSkillsInfo(taskId, IncrementSkillsStatsMode(sMonSummaryScreen->skillsPageMode));',
   'void ExtractMonSkillIvData(struct Pokemon *mon, struct PokeSummary *sum)',
   'void ExtractMonSkillEvData(struct Pokemon *mon, struct PokeSummary *sum)',
   'GetMonData(mon, MON_DATA_HP_EV)','GetMonData(mon, MON_DATA_SPEED_EV)',
   'P_SUMMARY_SCREEN_IV_EV_VALUES','P_SUMMARY_SCREEN_IV_EV_BOX_ONLY',
   'P_SUMMARY_SCREEN_IV_ONLY','P_SUMMARY_SCREEN_EV_ONLY','ChangeStatLabel(mode);',
   'P_FLAG_SUMMARY_SCREEN_IV_EV_INFO',
   String.raw`    [PSS_LABEL_WINDOW_PROMPT_UTILITY] = {
        .bg = 0,
        .tilemapLeft = 22,
        .tilemapTop = 0,
        .width = 8,
        .height = 2,
        .paletteNum = 7,
        .baseBlock = 89,
    },`,
   'GetStringRightAlignXOffset(FONT_NORMAL, promptText, 62)',
   String.raw`        if (ShouldShowIvEvPrompt())
        {
            if (mode == SUMMARY_SKILLS_MODE_STATS)
            {
                if (P_SUMMARY_SCREEN_EV_ONLY)
                    promptText = gText_SkillPageEvs;
                else
                    promptText = gText_SkillPageIvs;
            }
            else if (mode == SUMMARY_SKILLS_MODE_IVS)
            {
                if (P_SUMMARY_SCREEN_IV_ONLY)
                    promptText = gText_SkillPageStats;
                else
                    promptText = gText_SkillPageEvs;
            }
            else if (mode == SUMMARY_SKILLS_MODE_EVS)
            {
                promptText = gText_SkillPageStats;
            }
        }`
  ].join('\n'),
  'src/graphics.c':'#if P_SUMMARY_SCREEN_IV_EV_TILESET\n"graphics/summary_screen/iv_ev_tiles.png"\n#endif\n',
  'graphics/summary_screen/iv_ev_tiles.png':'fixture (source presence only)',
 }).map(([k,v])=>[k,bytes(v)]));
}
function changed(h){return toggled.reduce((s,n)=>s.replace(n+'   FALSE',n+'   TRUE'),h);}
test('native numeric IV/EV summary is opt-in, exports three literals and explicit prompt, then reimports',async()=>{
 for(const eol of ['\n','\r\n']){
  const h=header.replaceAll('\n',eol),i=await importSourceEntries(fixture(h),'Expansion');
  assert.equal(i.inventory.features.find(r=>r.id===id)?.value,false);
  assert.equal(prepareSourceExport(i.files,i.settings,{}).report.changes.length,0);
  const enabled=prepareSourceExport(i.files,{...i.settings,features:{[id]:true}},{});
  assert.deepEqual(enabled.report.changes.map(r=>r.path),[path,'src/pokemon_summary_screen.c']);
  assert.match(text(enabled.files.get('src/pokemon_summary_screen.c')),/A: Switch view/);
  assert.equal(text(enabled.files.get(path)),changed(h));
  assert.equal(text(i.files.get(path)),h);
  const j=await importSourceEntries(enabled.files,'Reopened');
  assert.equal(j.inventory.features.find(r=>r.id===id).value,true);
  const off=prepareSourceExport(j.files,{...j.settings,features:{[id]:false}},{});
  assert.equal(text(off.files.get(path)),h);
 }
});
test('native numeric IV/EV summary refuses stale/conditional/unknown configurations',()=>{
 const invalid=[
  h=>h.replace('P_SUMMARY_SCREEN_IV_EV_INFO   FALSE','P_SUMMARY_SCREEN_IV_EV_INFO   CUSTOM'),
  h=>h.replace('#define P_SUMMARY_SCREEN_IV_EV_INFO','#if CUSTOM\n#define P_SUMMARY_SCREEN_IV_EV_INFO').replace('#endif // GUARD','#endif\n#endif // GUARD'),
  h=>h.replace('#define P_SUMMARY_SCREEN_IV_EV_INFO','//#define P_SUMMARY_SCREEN_IV_EV_INFO'),
  h=>h.replace('#endif // GUARD','#define P_SUMMARY_SCREEN_IV_EV_INFO TRUE\n#endif // GUARD'),
  h=>h.replace('#endif // GUARD','#undef P_SUMMARY_SCREEN_IV_EV_INFO\n#endif // GUARD'),
  h=>h.replace('P_SUMMARY_SCREEN_IV_EV_BOX_ONLY FALSE','P_SUMMARY_SCREEN_IV_EV_BOX_ONLY TRUE'),
  h=>h.replace('P_SUMMARY_SCREEN_IV_ONLY FALSE','P_SUMMARY_SCREEN_IV_ONLY TRUE'),
  h=>h.replace('P_SUMMARY_SCREEN_EV_ONLY FALSE','P_SUMMARY_SCREEN_EV_ONLY TRUE'),
  h=>h.replace('P_FLAG_SUMMARY_SCREEN_IV_EV_INFO 0','P_FLAG_SUMMARY_SCREEN_IV_EV_INFO 32'),
 ];
 for(const mutate of invalid){
   const f=fixture(mutate(header)),r=scanFeatures(f);
   assert.ok(!r.some(x=>x.id===id));assert.throws(()=>applyFeatures(f,r,{[id]:true}),/Saved feature missing/);
 }
 for(const p of ['src/pokemon_summary_screen.c','src/graphics.c','graphics/summary_screen/iv_ev_tiles.png']){
  const f=fixture();f.delete(p);assert.ok(!scanFeatures(f).some(r=>r.id===id));
 }
 const f=fixture();f.set('Makefile',bytes('ROM_NAME = pokefirered'));f.delete('include/config/battle.h');
 assert.ok(!scanFeatures(f).some(r=>r.id===id));
 const valid=fixture(),rows=scanFeatures(valid);
 valid.set(path,bytes(header.replace('P_SUMMARY_SCREEN_IV_EV_INFO   FALSE','P_SUMMARY_SCREEN_IV_EV_INFO   CUSTOM')));
 assert.throws(()=>applyFeatures(valid,rows,{[id]:true}),/source gameplay implementation changed/);
 const overlap=fixture();overlap.set('src/pokemon_summary_screen.c',bytes(text(overlap.get('src/pokemon_summary_screen.c'))+'\n.width = 8, .height = 2, .paletteNum = 7, .baseBlock = 700,\n'));assert.ok(!scanFeatures(overlap).some(r=>r.id===id));
 const unknown=fixture();unknown.set('src/pokemon_summary_screen.c',bytes(text(unknown.get('src/pokemon_summary_screen.c'))+'\n.width = 8, .height = 2, .paletteNum = 7, .baseBlock = SOME_MACRO,\n'));assert.ok(!scanFeatures(unknown).some(r=>r.id===id));
});

test('stock native IV/EV option requires exact reviewed stock source, never just a ROM/header',()=>{
 const f=fixture();f.delete(path);assert.ok(!scanFeatures(f).some(r=>r.name==='POKEBACON_STOCK_IV_EV_SUMMARY'));
});
test('reviewed stock source round trips and rejects any partial edit or source drift',{
 skip:(!process.env.POKE_BACON_STOCK_SUMMARY_SOURCE||!process.env.POKE_BACON_STOCK_POKEMON_HEADER)&&'Provide the exact reviewed pret source files; they are not distributed by Studio.',
},async()=>{
 const fs=await import('node:fs'),stockPath='src/pokemon_summary_screen.c',stockId=stockPath+'::POKEBACON_STOCK_IV_EV_SUMMARY';
 const st=fs.readFileSync(process.env.POKE_BACON_STOCK_SUMMARY_SOURCE,'utf8'),ph=fs.readFileSync(process.env.POKE_BACON_STOCK_POKEMON_HEADER,'utf8');
 for(const eol of ['\n','\r\n']){
  const f=fixture();f.delete(path);f.delete('include/config/battle.h');f.set('Makefile',bytes('ROM_NAME = pokeemerald'));
  const original=st.replaceAll('\n',eol);f.set(stockPath,bytes(original));f.set('include/pokemon.h',bytes(ph));
  const i=await importSourceEntries(f,'Stock Emerald source');
  assert.equal(i.inventory.features.find(r=>r.id===stockId)?.value,false);
  const enabled=prepareSourceExport(i.files,{...i.settings,features:{[stockId]:true}},{});
  assert.deepEqual(enabled.report.changes.map(c=>c.path),[stockPath]);
  const modified=text(enabled.files.get(stockPath));
  assert.match(modified,/PokeBacon: read-only stat display mode/);
  assert.match(modified,/MON_DATA_HP_IV, MON_DATA_ATK_IV, MON_DATA_DEF_IV/);
  assert.match(modified,/MON_DATA_SPATK_EV, MON_DATA_SPDEF_EV, MON_DATA_SPEED_EV/);
  assert.match(modified,/GetMonData\(&sMonSummaryScreen->currentMon/);
  assert.ok(!modified.includes('SetMonData(&sMonSummaryScreen->currentMon'));
  const j=await importSourceEntries(enabled.files,'Reopened stock');
  assert.equal(j.inventory.features.find(r=>r.id===stockId)?.value,true);
  assert.equal(text(prepareSourceExport(j.files,{...j.settings,features:{[stockId]:false}},{}).files.get(stockPath)),original);
  const stale=new Map(i.files);stale.set(stockPath,bytes(original+'\n// unknown code change'));
  assert.ok(!scanFeatures(stale).some(r=>r.id===stockId));
  const broken=new Map(enabled.files);broken.set(stockPath,bytes(modified.replace('PokeBaconCycleSkills();','PokeBaconCycleSkills(); // changed')));
  assert.ok(!scanFeatures(broken).some(r=>r.id===stockId));
 }
});
