import {sourceBytes,sourceText} from './source-archive.js';
import {crc32} from './zip.js';
import {inspectSourceCries,sourceCrySample} from './source-cries.js';
const PATH='src/title_screen.c',CRC=0x224dc3cc;
const ANCHOR='void CB2_InitTitleScreen(void)\n{';
const ENTRY='\n#if IS_HNS\n    PBInitNativeTitle();\n    return;\n#endif\n';
const BEGIN='/* POKEBACON_NATIVE_TITLE_BEGIN */\n',END='/* POKEBACON_NATIVE_TITLE_END */\n';
const sizes=[2048,2048,256,256,256,256];
const SOUND_ANCHOR='static void UpdateLegendaryMarkingColor(u8);\n';
const SOUND_BEGIN='/* POKEBACON_TITLE_SOUND_BEGIN ';
const SOUND_END='/* POKEBACON_TITLE_SOUND_END */\n';
const START='    if (JOY_NEW(A_BUTTON) || JOY_NEW(START_BUTTON))\n    {\n        FadeOutBGM(4);\n        BeginNormalPaletteFade(PALETTES_ALL, 0, 0, 16, RGB_WHITEALPHA);\n        SetMainCallback2(CB2_GoToMainMenu);\n    }';
const WITH_START=START.replace('        FadeOutBGM(4);','        FadeOutBGM(4);\n        PBStartTitleCry();');
const WITH_START_DUCK=START.replace('        FadeOutBGM(4);','        PBStartTitleCry();');
const MAIN='static void CB2_GoToMainMenu(void)\n{\n    if (!UpdatePaletteFade())\n        SetMainCallback2(CB2_InitMainMenu);\n}';
const WITH_MAIN='static void CB2_GoToMainMenu(void)\n{\n    bool8 fading = UpdatePaletteFade();\n    bool8 waitingForCry = PBTitleCryWait();\n    if (!fading && !waitingForCry)\n        SetMainCallback2(CB2_InitMainMenu);\n}';
const speciesOK=s=>typeof s==='string'&&/^SPECIES_[A-Z0-9_]+$/.test(s)&&s.length<=90;
export function titleSoundLayerBlock(species,duck=true){
 if(!speciesOK(species))throw Error('Invalid title cry species.');
 return SOUND_BEGIN+species+' */\n'+`
#if IS_HNS
#include "pokemon.h"
#include "constants/species.h"
static bool8 sPBTitleCryPending;
static bool8 sPBTitleCrySeen;
static u16 sPBTitleCryTicks;
#endif
static void PBStartTitleCry(void)
{
#if IS_HNS
    if (sPBTitleCryPending || !IsSpeciesEnabled(${species}) || GetCryIdBySpecies(${species}) == CRY_NONE)
        ${duck?' { FadeOutBGM(4); return; }':'return;'}
    // The existing normal cry sample/driver is used. Avoid the BGM ducking
    // task: the title fade callback does not run tasks.
    ${duck?'m4aMPlayVolumeControl(&gMPlayInfo_BGM, TRACKS_ALL, 32);\n    ':''}PlayCry_NormalNoDucking(${species}, 0, CRY_VOLUME, CRY_PRIORITY_NORMAL);
    sPBTitleCryPending = TRUE;
    sPBTitleCrySeen = FALSE;
    sPBTitleCryTicks = 0;
${duck?'#else\n    FadeOutBGM(4);\n':''}#endif
}
static bool8 PBTitleCryWait(void)
{
#if IS_HNS
    if (!sPBTitleCryPending)
        return FALSE;
    ${duck?'m4aMPlayVolumeControl(&gMPlayInfo_BGM, TRACKS_ALL, 32);\n    ':''}sPBTitleCryTicks++;
    if (IsCryPlaying())
        sPBTitleCrySeen = TRUE;
    else if (sPBTitleCrySeen)
    {
        IsCryPlayingOrClearCrySongs();
        ${duck?'m4aMPlayStop(&gMPlayInfo_BGM);\n        ':''}sPBTitleCryPending = FALSE;
        return FALSE;
    }
    // Sound-channel setup can lag a frame. A bounded startup and overall
    // timeout prevent a disabled/unavailable cry from blocking Continue.
    if ((!sPBTitleCrySeen && sPBTitleCryTicks >= 8) || sPBTitleCryTicks >= 240)
    {
        StopCryAndClearCrySongs();
        ${duck?'m4aMPlayStop(&gMPlayInfo_BGM);\n        ':''}sPBTitleCryPending = FALSE;
        return FALSE;
    }
    return TRUE;
#else
    return FALSE;
#endif
}
`+SOUND_END;
}
export function transformTitleSound(code,species,duck=true){
 const starts=code.split(START).length-1;
 if(!speciesOK(species)||![1,2].includes(starts)||code.split(MAIN).length!==2||code.split(SOUND_ANCHOR).length!==2||code.includes(SOUND_BEGIN))throw Error('Reviewed title sound anchors changed.');
 return code.replace(SOUND_ANCHOR,SOUND_ANCHOR+titleSoundLayerBlock(species,duck)).replaceAll(START,duck?WITH_START_DUCK:WITH_START).replace(MAIN,WITH_MAIN);
}
export function stripTitleSound(code){
 if(!code.includes(SOUND_BEGIN))return {code,species:null};
 const start=code.indexOf(SOUND_BEGIN),end=code.indexOf(SOUND_END),found=code.slice(start).match(/^\/\* POKEBACON_TITLE_SOUND_BEGIN (SPECIES_[A-Z0-9_]+) \*\/\n/);
 if(!found||end<start||code.indexOf(SOUND_BEGIN,start+SOUND_BEGIN.length)!==-1||code.indexOf(SOUND_END,end+SOUND_END.length)!==-1)return null;
 const species=found[1],owned=code.slice(start,end+SOUND_END.length);
 let duck=true;
 try { if(titleSoundLayerBlock(species)!==owned){duck=false;if(titleSoundLayerBlock(species,false)!==owned)return null;} } catch{return null;}
 const startAnchor=duck?WITH_START_DUCK:WITH_START;
 const starts=code.split(startAnchor).length-1;
 if(![1,2].includes(starts)||code.split(WITH_MAIN).length!==2)return null;
 const clean=(code.slice(0,start)+code.slice(end+SOUND_END.length)).replaceAll(startAnchor,START).replace(WITH_MAIN,MAIN);
 try{if(transformTitleSound(clean,species,duck)!==code)return null;}catch{return null;}
 return {code:clean,species};
}

const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
function bytes(s,len){if(typeof s!=='string'||s.length%2||s.length>65536||!/^([0-9a-f]{2})+$/.test(s)||len!==undefined&&s.length!==len*2)throw Error('Invalid title pack bytes.');return Uint8Array.from(s.match(/../g),x=>parseInt(x,16));}
function profile(files,engine){
 if(engine!=='pokeemerald'||!files.has(PATH)||!files.has('include/constants/global.h')||!files.has('Makefile'))return null;
 const flags=sourceText(files.get('include/constants/global.h')).replaceAll('\r\n','\n'),mk=sourceText(files.get('Makefile'));
 if(!/#elif defined\(POKEMON_HNS\)\n[ \t]*#define GAME_VERSION \(VERSION_EMERALD\)\n[ \t]*#define IS_FRLG 0\n[ \t]*#define IS_HNS 1/.test(flags)||!mk.includes('POKEMON_HNS'))return null;
 const original=sourceText(files.get(PATH)).replaceAll('\r\n','\n'),sound=stripTitleSound(original);
 if(!sound)return null;
 let code=sound.code;
 // Exact stock source is required; future native packs may be replaced only
 // when their owned block and hook can be removed to that same reviewed base.
 let enabled=false,imported=null;
 if(code.includes(BEGIN)){
  const start=code.indexOf(BEGIN),end=code.indexOf(END);
  if(start<0||end<start||code.indexOf(BEGIN,start+BEGIN.length)!==-1||code.indexOf(END,end+END.length)!==-1)return null;
  const owned=code.slice(start,end+END.length);
  try { imported=importedPack(owned);if(block(imported)!==owned)return null; } catch{return null;}
  const clean=code.slice(0,start)+code.slice(end+END.length);
  if(clean.split(ANCHOR+ENTRY).length!==2)return null;
  code=clean.replace(ANCHOR+ENTRY,ANCHOR);enabled=true;
 }
 if(crc32(sourceBytes(code))!==CRC||code.split(ANCHOR).length!==2)return null;
 return {code,enabled,titleCode:sound.code,soundSpecies:sound.species,soundDuck:Boolean(sound.species&&original.includes('m4aMPlayVolumeControl(&gMPlayInfo_BGM, TRACKS_ALL, 32);')),titleBlink:imported?.blink??null,titleCarryMusic:imported?.carryTitleMusic===true,titleMusicPCM:imported?.musicPCM===true,titleSeamless:imported?.seamless===true};
}
export const inspectNativeTitle=(files,engine)=>profile(files,engine);
export function validateNativeTitle(settings){
 const p=settings.nativeTitle;if(p===undefined)return;
 if(!p||![1,2].includes(p.version)||!Object.keys(p).every(k=>['version','label','bg','map','bgPal','objPal','frames',...(p.version===2?['portraitY','blink','confirmDuck','carryTitleMusic','musicPCM','seamless']:[])].includes(k))||typeof p.label!=='string'||p.label.length>100||!Array.isArray(p.frames)||p.frames.length!==3)throw Error('Invalid native title pack.');
 const tileBytes=p.version===2?64:32;
 if(p.musicPCM!==undefined&&p.musicPCM!==true)throw Error('Title PCM music must be explicitly true or omitted.');
 if(p.version===2&&(!Number.isInteger(p.portraitY)||p.portraitY<0||p.portraitY>96))throw Error('8bpp title portrait Y must be 0–96.');
 if(p.musicPCM&&p.carryTitleMusic)throw Error('Explicit title PCM start cannot combine with title carry.');
 if(p.carryTitleMusic!==undefined&&p.carryTitleMusic!==true)throw Error('Title music carry must be explicitly true or omitted.');
 if(p.seamless!==undefined&&(p.seamless!==true||p.carryTitleMusic!==true))throw Error('Seamless title requires explicit carry of the reviewed native title song.');
 if(p.confirmDuck!==undefined&&typeof p.confirmDuck!=='boolean')throw Error('Title confirmation duck must be a boolean.');
 if(p.blink!==undefined){const b=p.blink;if(!b||!Object.keys(b).every(k=>['starts','cycle'].includes(k))||!Number.isInteger(b.cycle)||b.cycle<60||b.cycle>3600||!Array.isArray(b.starts)||b.starts.length<1||b.starts.length>24||b.starts.some((n,i)=>!Number.isInteger(n)||n<8||n+8>=b.cycle||(i>0&&n<b.starts[i-1]+16))||b.cycle-b.starts.at(-1)+b.starts[0]<16)throw Error('Title blink timing requires 1–24 ordered VBlank starts with safe gaps and a 60–3600 VBlank cycle.');}
 const bg=bytes(p.bg),map=bytes(p.map,2048),bgPal=bytes(p.bgPal,p.version===2?512:32),objPal=bytes(p.objPal,32);if(bg.length%tileBytes||bg.length<tileBytes||bg.length>tileBytes*512||bg.slice(0,tileBytes).some(Boolean))throw Error('Title BG requires a blank first tile and 1–512 indexed tiles.');
 for(let i=0;i<map.length;i+=2){const entry=map[i]|(map[i+1]<<8);if(entry>=0x1000||(entry&1023)>=bg.length/tileBytes)throw Error('Title tilemap references an unavailable tile or palette bank.');}
 for(const pal of [bgPal,objPal])for(let i=1;i<pal.length;i+=2)if(pal[i]&128)throw Error('Title palettes must contain valid BGR555 colours.');
 for(const frame of p.frames){if(!Array.isArray(frame)||frame.length!==6)throw Error('Each title portrait needs six object parts.');frame.forEach((part,i)=>bytes(part,sizes[i]));}
}
// Generic canonical pack: Title.4bpp, Title.map, Title.gbapal,
// Portrait.gbapal and Frame{0..2}-{0..5}.4bpp. The same reviewed
// assets may also be imported directly from a layered R16 companion ZIP.
// No scripts, audio, video or executable content from the archive is used.
export function nativeTitleFromFiles(entries,label='Title pack'){
 const companion=entries.has('Addon/BG/Title.4bpp'),wide=entries.has('Title.8bpp');
 if(wide&&(companion||entries.has('Title.4bpp')))throw Error('Choose one title BG format.');
 const get=n=>{const b=entries.get(n);if(!(b instanceof Uint8Array))throw Error('Missing title pack file: '+n);return hex(b);};
 const b=companion?'Addon/BG/':'',root=companion?'R16/':'';
 const metadata=wide?JSON.parse(sourceText(entries.get('Title.json')||new Uint8Array())):null;
 if(wide&&(!metadata||metadata.version!==2||!Object.keys(metadata).every(k=>['version','portraitY','blink','confirmDuck','carryTitleMusic','musicPCM','seamless'].includes(k))))throw Error('Invalid 8bpp title manifest.');
 const p={version:wide?2:1,label:String(label).slice(0,100),...(wide?{portraitY:metadata.portraitY,...(metadata.blink===undefined?{}:{blink:metadata.blink}),...(metadata.confirmDuck===undefined?{}:{confirmDuck:metadata.confirmDuck}),...(metadata.carryTitleMusic===undefined?{}:{carryTitleMusic:metadata.carryTitleMusic}),...(metadata.musicPCM===undefined?{}:{musicPCM:metadata.musicPCM}),...(metadata.seamless===undefined?{}:{seamless:metadata.seamless})}:{}),bg:get(wide?'Title.8bpp':b+'Title.4bpp'),map:get(b+'Title.map'),bgPal:get(b+'Title.gbapal'),objPal:get(companion?root+'Pikachu.gbapal':'Portrait.gbapal'),frames:Array.from({length:3},(_,f)=>Array.from({length:6},(_,i)=>get(companion?root+'Objects/Menu'+f+'-'+i+'.4bpp':'Frame'+f+'-'+i+'.4bpp')))};
 validateNativeTitle({nativeTitle:p});return p;
}
const array=(name,hexstr)=>'static const u16 '+name+'[] = {\n'+Array.from(bytes(hexstr)).reduce((a,n,i)=>{if(!(i&1))a.push('0x'+hexstr.slice(2*i+2,2*i+4)+hexstr.slice(2*i,2*i+2));return a;},[]).map((n,i)=>n+(i%12===11?',\n':', ')).join('')+'\n};\n';
export function renderNativeTitleBlock(p){validateNativeTitle({nativeTitle:p});return block(p);}
function block(p){
 const data=[array('sPBTitleBg',p.bg),array('sPBTitleMap',p.map),array('sPBTitleBgPal',p.bgPal),array('sPBTitleObjPal',p.objPal),...p.frames.map((f,i)=>array('sPBTitleFrame'+i,f.join('')))].join('\n');
 return BEGIN+'#if IS_HNS\n'+data+`
static u16 sPBTitleTimer;
${p.confirmDuck===true?'/* POKEBACON_TITLE_CONFIRM_DUCK true */\n':p.confirmDuck===false?'/* POKEBACON_TITLE_CONFIRM_DUCK false */\n':''}${p.blink? `/* POKEBACON_TITLE_BLINK ${p.blink.cycle} ${p.blink.starts.join(',')} */
static const u16 sPBTitleBlinkStarts[] = {${p.blink.starts.join(', ')}};
static u32 PBTitleBlinkFrame(u16 timer)
{
    for (u32 i = 0; i < ARRAY_COUNT(sPBTitleBlinkStarts); i++)
    {
        u16 start = sPBTitleBlinkStarts[i];
        if (timer >= start && timer < start + 8)
        {
            u16 elapsed = timer - start;
            return elapsed < 2 || elapsed >= 6 ? 1 : 2;
        }
    }
    return 0;
}
` : ''}static void PBTitleVBlank(void)
{
    LoadOam();
    TransferPlttBuffer();
}
static void PBTitlePose(u32 frame)
{
    static const u16 x[] = {56, 120, 56, 88, 120, 152};
    static const u16 y[] = {${p.version===2?[p.portraitY,p.portraitY,...Array(4).fill(p.portraitY+64)].join(', '):'82, 82, 146, 146, 146, 146'}};
    static const u16 tiles[] = {0, 64, 128, 136, 144, 152};
    for (u32 i = 0; i < 6; i++)
    {
        struct OamData *o = &gMain.oamBuffer[i];
        o->x = x[i]; o->y = y[i];
        o->affineMode = ST_OAM_AFFINE_OFF;
        o->objMode = ST_OAM_OBJ_NORMAL;
        o->bpp = ST_OAM_4BPP;
        o->mosaic = FALSE;
        o->shape = i < 2 ? ST_OAM_SQUARE : ST_OAM_H_RECTANGLE;
        o->size = i < 2 ? ST_OAM_SIZE_3 : ST_OAM_SIZE_2;
        o->matrixNum = 0;
        o->tileNum = frame * 160 + tiles[i];
        o->paletteNum = 0;
        o->priority = 0;
    }
}
static void PBTitleMain(void)
{${p.musicPCM&&!p.confirmDuck?'\n    if (JOY_NEW(A_BUTTON) || JOY_NEW(START_BUTTON))\n        m4aSongNumStop(MUS_HG_TITLE, FALSE);':''}
    if (JOY_NEW(A_BUTTON) || JOY_NEW(START_BUTTON))
    {
        FadeOutBGM(4);
        BeginNormalPaletteFade(PALETTES_ALL, 0, 0, 16, RGB_WHITEALPHA);
        SetMainCallback2(CB2_GoToMainMenu);
    }
    else if (JOY_HELD(CLEAR_SAVE_BUTTON_COMBO) == CLEAR_SAVE_BUTTON_COMBO)
        SetMainCallback2(CB2_GoToClearSaveDataScreen);
    else if (JOY_HELD(RESET_RTC_BUTTON_COMBO) == RESET_RTC_BUTTON_COMBO && CanResetRTC() == TRUE)
    {
        FadeOutBGM(4);
        BeginNormalPaletteFade(PALETTES_ALL, 0, 0, 16, RGB_BLACK);
        SetMainCallback2(CB2_GoToResetRtcScreen);
    }
    else if (JOY_HELD(BERRY_UPDATE_BUTTON_COMBO) == BERRY_UPDATE_BUTTON_COMBO)
    {
        FadeOutBGM(4);
        BeginNormalPaletteFade(PALETTES_ALL, 0, 0, 16, RGB_BLACK);
        SetMainCallback2(CB2_GoToBerryFixScreen);
    }
    else
    {
        if (++sPBTitleTimer >= ${p.blink?p.blink.cycle:60})
            sPBTitleTimer = 0;
        PBTitlePose(${p.blink?'PBTitleBlinkFrame(sPBTitleTimer)':'sPBTitleTimer / 20'});
        UpdatePaletteFade();
        if ((gMPlayInfo_BGM.status & 0xFFFF) == 0)
        {
            BeginNormalPaletteFade(PALETTES_ALL, 0, 0, 16, RGB_WHITEALPHA);
            SetMainCallback2(CB2_GoToCopyrightScreen);
        }
    }
}
static void PBInitNativeTitle(void)
{
    SetVBlankCallback(NULL);
    SetHBlankCallback(NULL);
    REG_DISPCNT = DISPCNT_FORCED_BLANK;
    SetGpuReg(REG_OFFSET_BLDCNT, 0);
    SetGpuReg(REG_OFFSET_BLDALPHA, 0);
    SetGpuReg(REG_OFFSET_BLDY, 0);
    SetGpuReg(REG_OFFSET_BG0HOFS, 0);
    SetGpuReg(REG_OFFSET_BG0VOFS, 0);
    SetGpuReg(REG_OFFSET_BG0CNT, BGCNT_PRIORITY(1) | BGCNT_CHARBASE(0) | BGCNT_SCREENBASE(31) | ${p.version===2?'BGCNT_256COLOR':'BGCNT_16COLOR'} | BGCNT_TXT256x256);
    ScanlineEffect_Stop();
    ResetTasks();
    ResetSpriteData();
    FreeAllSpritePalettes();
    ResetPaletteFade();
    DmaFill16(3, 0, (void *)VRAM, VRAM_SIZE);
    DmaFill16(3, 0, (void *)PLTT, PLTT_SIZE);
    DmaCopy16(3, sPBTitleBg, (void *)BG_CHAR_ADDR(0), sizeof(sPBTitleBg));
    DmaCopy16(3, sPBTitleMap, (void *)BG_SCREEN_ADDR(31), sizeof(sPBTitleMap));
    DmaCopy16(3, sPBTitleFrame0, (void *)OBJ_VRAM0, sizeof(sPBTitleFrame0));
    DmaCopy16(3, sPBTitleFrame1, (void *)(OBJ_VRAM0 + sizeof(sPBTitleFrame0)), sizeof(sPBTitleFrame1));
    DmaCopy16(3, sPBTitleFrame2, (void *)(OBJ_VRAM0 + 2 * sizeof(sPBTitleFrame0)), sizeof(sPBTitleFrame2));
    LoadPalette(sPBTitleBgPal, BG_PLTT_ID(0), ${p.version===2?'sizeof(sPBTitleBgPal)':'PLTT_SIZE_4BPP'});
    LoadPalette(sPBTitleObjPal, OBJ_PLTT_ID(0), PLTT_SIZE_4BPP);
    // Transparent BG tile zero is the white title backdrop.
    const u16 white = RGB_WHITE;
    LoadPalette(&white, BG_PLTT_ID(0), sizeof(white));
    gMain.oamLoadDisabled = FALSE;
    sPBTitleTimer = 0;
    PBTitlePose(0);
    ${p.seamless?'/* POKEBACON_TITLE_SEAMLESS */':'BeginNormalPaletteFade(PALETTES_ALL, 0, 16, 0, RGB_WHITEALPHA);'}
    LoadOam();
    TransferPlttBuffer();
    SetVBlankCallback(PBTitleVBlank);
    EnableInterrupts(INTR_FLAG_VBLANK);
    SetGpuReg(REG_OFFSET_DISPCNT, DISPCNT_MODE_0 | DISPCNT_BG0_ON | DISPCNT_OBJ_ON | DISPCNT_OBJ_1D_MAP);
    // Preserve the imported engine's title music selection; no pack audio loaded.
    ${p.carryTitleMusic?'m4aSongNumStartOrChange(MUS_HG_TITLE, FALSE);':p.musicPCM?'m4aSongNumStart(MUS_HG_TITLE, FALSE);':'m4aSongNumStart(MUS_HG_TITLE, FlagGet(FLAG_SYS_GBS_ENABLED));'}
    SetMainCallback2(PBTitleMain);
}
#endif
`+END;
}
function importedPack(owned){
 const read=name=>{
  const m=owned.match(new RegExp('static const u16 '+name+'\\[\\] = \\{([\\s\\S]*?)\\n\\};'));
  if(!m)throw Error('Title data missing.');
  const words=m[1].match(/0x[0-9a-f]{4}/g)||[];
  return words.map(w=>w.slice(4,6)+w.slice(2,4)).join('');
 };
 const wide=owned.includes('BGCNT_SCREENBASE(31) | BGCNT_256COLOR');
 const y=wide?owned.match(/static const u16 y\[\] = \{(\d+), /):null;
 const confirmDuck=owned.match(/\/\* POKEBACON_TITLE_CONFIRM_DUCK (true|false) \*\//);
 const blink=owned.match(/\/\* POKEBACON_TITLE_BLINK (\d+) ([\d,]+) \*\//);
 const p={version:wide?2:1,label:'Imported title',...(wide?{portraitY:y?Number(y[1]):-1,...(blink?{blink:{cycle:Number(blink[1]),starts:blink[2].split(',').map(Number)}}:{}),...(confirmDuck?{confirmDuck:confirmDuck[1]==='true'}:{}),...(owned.includes('m4aSongNumStartOrChange(MUS_HG_TITLE, FALSE);')?{carryTitleMusic:true}:{}),...(owned.includes('m4aSongNumStart(MUS_HG_TITLE, FALSE);')?{musicPCM:true}:{}),...(owned.includes('/* POKEBACON_TITLE_SEAMLESS */')?{seamless:true}:{})}:{}),bg:read('sPBTitleBg'),map:read('sPBTitleMap'),bgPal:read('sPBTitleBgPal'),objPal:read('sPBTitleObjPal'),frames:Array.from({length:3},(_,i)=>{const raw=read('sPBTitleFrame'+i);let at=0;return sizes.map(n=>{const part=raw.slice(at,at+n*2);at+=n*2;return part;});})};
 validateNativeTitle({nativeTitle:p}); return p;
}
export function applyNativeTitle(original,files,engine,settings){
 if(settings.nativeTitle===undefined)return files;
 validateNativeTitle(settings);
 const prior=profile(original,engine),current=profile(files,engine);
 if(!prior||!current||prior.code!==current.code||!original.get(PATH).every((v,i)=>files.get(PATH)[i]===v)||original.get(PATH).length!==files.get(PATH).length)throw Error('Native title import requires the reviewed Heart & Soul title source without concurrent title edits.');
 const duck=settings.nativeTitle.confirmDuck??prior.soundDuck;
 // Inherited ducking needs the explicit block marker when PCM is selected,
 // otherwise the early PCM stop would cut the music before the cry.
 const effective=duck&&settings.nativeTitle.musicPCM&&settings.nativeTitle.confirmDuck===undefined?{...settings.nativeTitle,confirmDuck:true}:settings.nativeTitle;
 let code=prior.code.replace(ANCHOR,block(effective)+ANCHOR+ENTRY);
 if(duck&&(!prior.soundSpecies||!soundApisReviewed(original,true)||!soundApisReviewed(files,true)))throw Error('Confirmation duck requires an existing reviewed native title cry.');
 if(prior.soundSpecies)code=transformTitleSound(code,prior.soundSpecies,duck);
 const out=new Map(files);out.set(PATH,sourceBytes(code));return out;
}

// Review the existing cry playback/wait/cleanup contract, not just a matching
// title source filename. These function pins do not include any audio bytes.
const SOUND_APIS={
 'src/sound.c':{PlayCry_NormalNoDucking:0x0f1539da,PlayCryInternal:0x8659c50d,IsCryPlaying:0xf55d882c,IsCryPlayingOrClearCrySongs:0x51660b1e,StopCryAndClearCrySongs:0x5c180e38},
 'src/pokemon.c':{GetCryIdBySpecies:0x0cc6eb8b,IsSpeciesEnabled:0xd7589d4a},
 'src/m4a.c':{IsPokemonCryPlaying:0x952045f9,SetPokemonCryTone:0x58b82845}
};
const TITLE_DUCK_APIS={...SOUND_APIS,'src/m4a.c':{...SOUND_APIS['src/m4a.c'],m4aMPlayVolumeControl:0xe5a17c68,m4aMPlayStop:0x12151e8d}};
function soundApisReviewed(files,duck=false){
 for(const [path,funcs] of Object.entries(duck?TITLE_DUCK_APIS:SOUND_APIS)){
  if(!files.has(path))return false;
  const code=sourceText(files.get(path)).replaceAll('\r\n','\n');
  for(const [name,hash] of Object.entries(funcs)){
   const matches=[...code.matchAll(new RegExp('^[^\\n]+\\b'+name+'\\([^\\n]*\\)\\n\\{[\\s\\S]*?^\\}','gm'))];
   if(matches.length!==1||crc32(sourceBytes(matches[0][0]))!==hash)return false;
  }
 }
 return true;
}
const titleCryLabel=s=>s.slice(8).toLowerCase().replaceAll('_',' ').replace(/\b\w/g,c=>c.toUpperCase());
export function titleSoundChoices(files,engine){
 const rows=inspectSourceCries(files,engine);if(!rows)return [];
 const bySpecies=new Map(),ambiguous=new Set();
 for(const row of rows)for(const species of row.aliases){
  if(!speciesOK(species))continue;
  if(bySpecies.has(species))ambiguous.add(species);else bySpecies.set(species,{species,label:titleCryLabel(species),row});
 }
 return [...bySpecies.values()].filter(c=>!ambiguous.has(c.species)).sort((a,b)=>a.label.localeCompare(b.label));
}
export function reviewNativeCryCue(files,engine,species){
 if(!speciesOK(species)||!soundApisReviewed(files))throw Error('Existing cry cue requires the reviewed native sound source.');
 const choice=titleSoundChoices(files,engine).find(c=>c.species===species);
 if(!choice)throw Error('Selected existing cry slot is unavailable.');
 const sample=sourceCrySample(files,choice.row);
 if(!sample.pcm.length||sample.pcm.length/sample.rate>3)throw Error('Select an existing cry of at most 3 seconds.');
 return choice;
}
export function inspectNativeTitleSound(files,engine){
 const p=profile(files,engine);if(!p||!soundApisReviewed(files))return null;
 const choices=titleSoundChoices(files,engine);
 if(!choices.length)return null;
 return {current:p.soundSpecies,choices};
}
export function validateNativeTitleSound(s){
 if(s.nativeTitleSound===undefined||s.nativeTitleSound===null)return;
 if(!speciesOK(s.nativeTitleSound))throw Error('Invalid title cry species.');
}
export function applyNativeTitleSound(original,files,engine,s){
 if(s.nativeTitleSound===undefined)return files;
 validateNativeTitleSound(s);
 const prior=profile(original,engine),current=profile(files,engine);
 if(!prior||!current||prior.code!==current.code||prior.soundSpecies!==current.soundSpecies||!soundApisReviewed(original)||!soundApisReviewed(files))throw Error('Title cry requires the reviewed Heart & Soul title and sound source.');
 const selected=s.nativeTitleSound;
 if(selected!==null){
  if(current.soundDuck&&(!soundApisReviewed(original,true)||!soundApisReviewed(files,true)))throw Error('Confirmation duck requires the reviewed native music controls.');
  const a=titleSoundChoices(original,engine).find(c=>c.species===selected),b=titleSoundChoices(files,engine).find(c=>c.species===selected);
  if(!a||!b||a.row.cry!==b.row.cry||a.row.path!==b.row.path)throw Error('The selected species no longer has the same reviewed native cry slot.');
  const sample=sourceCrySample(files,b.row);
  if(!sample.pcm.length||sample.pcm.length/sample.rate>3)throw Error('Select an existing cry of at most 3 seconds.');
 }
 if(current.soundSpecies===selected)return files;
 const out=new Map(files);out.set(PATH,sourceBytes(selected===null?current.titleCode:transformTitleSound(current.titleCode,selected,current.soundDuck)));return out;
}

// Report unsupported custom blocks without weakening the reviewed import guards.
export function nativeScreenCompatibilityNotices(files,engine,{opening,title,cry}){
 if(engine!=='pokeemerald')return [];
 const has=(path,marker)=>files.has(path)&&sourceText(files.get(path)).includes(marker);
 const notices=[];
 if(!opening&&has('src/intro_hns.c','POKEBACON_NATIVE_INTRO'))notices.push('The imported custom opening is not recognised. Keep the existing source; a reviewed compatibility adapter is required before replacing it.');
 if(!title&&has('src/title_screen.c','POKEBACON_NATIVE_TITLE_BEGIN'))notices.push('The imported custom title is not recognised. Keep the existing source; title graphics replacement is locked until a reviewed compatibility adapter is available.');
 if(!cry&&has('src/title_screen.c','POKEBACON_NATIVE_TITLE_BEGIN'))notices.push('Title confirmation cry editing is locked for this source profile. Existing sound settings are preserved.');
 return notices;
}

/** Read only: export recognised graphics arrays even if the runtime was customised.
 * This does not certify that the graphics pack can replace the current runtime.
 */
export function extractNativeTitleGraphics(files,engine){
 if(engine!=='pokeemerald'||!files.has(PATH))return null;
 const code=sourceText(files.get(PATH)).replaceAll('\r\n','\n');
 const start=code.indexOf(BEGIN),end=code.indexOf(END);
 if(start<0||end<start||code.indexOf(BEGIN,start+BEGIN.length)!==-1||code.indexOf(END,end+END.length)!==-1)return null;
 let p;try{p=importedPack(code.slice(start,end+END.length));}catch{return null;}
 const entries=new Map([[p.version===2?'Title.8bpp':'Title.4bpp',bytes(p.bg)],['Title.map',bytes(p.map)],['Title.gbapal',bytes(p.bgPal)],['Portrait.gbapal',bytes(p.objPal)]]);
 if(p.version===2){
  const metadata={version:2,portraitY:p.portraitY};
  for(const key of ['blink','confirmDuck','carryTitleMusic','musicPCM','seamless'])if(p[key]!==undefined)metadata[key]=p[key];
  entries.set('Title.json',sourceBytes(JSON.stringify(metadata,null,2)+'\n'));
 }
 p.frames.forEach((frame,f)=>frame.forEach((part,i)=>entries.set('Frame'+f+'-'+i+'.4bpp',bytes(part))));
 // Check canonical importer before exposing the download.
 nativeTitleFromFiles(entries,'Imported title');
 return entries;
}

/** Convert an exact 240 × 160 PNG's decoded RGBA into a replacement 8bpp BG.
 * Preserve portrait frames, palette and known timing. No source writes.
 */
export function replaceNativeTitleBackgroundRGBA(entries,rgba,width,height){
 const p=nativeTitleFromFiles(entries,'Background replacement');
 if(p.version!==2)throw Error('PNG background replacement requires a version 2 title pack.');
 if(width!==240||height!==160||!(rgba instanceof Uint8Array||rgba instanceof Uint8ClampedArray)||rgba.length!==width*height*4)throw Error('Choose a 240 × 160 RGBA PNG.');
 const colors=[32767],lookup=new Map([[32767,0]]),indexes=new Uint8Array(width*height);
 for(let i=0;i<indexes.length;i++){
  const j=i*4,a=rgba[j+3];
  if(a!==0&&a!==255)throw Error('Use fully opaque or transparent pixels; partial transparency is unsupported.');
  const color=a===0?32767:(rgba[j]>>3)|((rgba[j+1]>>3)<<5)|((rgba[j+2]>>3)<<10);
  if(!lookup.has(color)){
   if(colors.length>=256)throw Error('Title BG exceeds 256 BGR555 colours including white.');
   lookup.set(color,colors.length);colors.push(color);
  }
  indexes[i]=lookup.get(color);
 }
 const tileKey=b=>Array.from(b).join(','),blank=new Uint8Array(64),tiles=[blank],byTile=new Map([[tileKey(blank),0]]);
 const map=new Uint8Array(2048),mapWords=new DataView(map.buffer);
 for(let y=0;y<20;y++)for(let x=0;x<30;x++){
  const tile=new Uint8Array(64);
  for(let row=0;row<8;row++)tile.set(indexes.subarray((y*8+row)*width+x*8,(y*8+row)*width+x*8+8),row*8);
  const key=tileKey(tile);
  if(!byTile.has(key)){
   if(tiles.length>=512)throw Error('Title BG exceeds 512 distinct tiles including blank tile zero. Simplify the artwork.');
   byTile.set(key,tiles.length);tiles.push(tile);
   for(const [flag,h,v] of [[1024,true,false],[2048,false,true],[3072,true,true]]){
    const flipped=new Uint8Array(64);for(let j=0;j<64;j++)flipped[j]=tile[(v?7-(j>>3):j>>3)*8+(h?7-(j&7):j&7)];
    const k=tileKey(flipped);if(!byTile.has(k))byTile.set(k,(tiles.length-1)|flag);
   }
  }
  mapWords.setUint16((y*32+x)*2,byTile.get(key),true);
 }
 const bg=new Uint8Array(tiles.length*64);tiles.forEach((tile,i)=>bg.set(tile,i*64));
 const pal=new Uint8Array(512),palWords=new DataView(pal.buffer);colors.forEach((c,i)=>palWords.setUint16(i*2,c,true));
 const out=new Map(entries);out.set('Title.8bpp',bg);out.set('Title.map',map);out.set('Title.gbapal',pal);
 nativeTitleFromFiles(out,'Background replacement');
 return out;
}

