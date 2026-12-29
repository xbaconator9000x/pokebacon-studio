import {sourceBytes,sourceText} from './source-archive.js';
import {crc32} from './zip.js';
const PATH='src/title_screen.c',CRC=0x224dc3cc;
const ANCHOR='void CB2_InitTitleScreen(void)\n{';
const ENTRY='\n#if IS_HNS\n    PBInitNativeTitle();\n    return;\n#endif\n';
const BEGIN='/* POKEBACON_NATIVE_TITLE_BEGIN */\n',END='/* POKEBACON_NATIVE_TITLE_END */\n';
const sizes=[2048,2048,256,256,256,256];
const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
function bytes(s,len){if(typeof s!=='string'||s.length%2||s.length>32768||!/^([0-9a-f]{2})+$/.test(s)||len!==undefined&&s.length!==len*2)throw Error('Invalid title pack bytes.');return Uint8Array.from(s.match(/../g),x=>parseInt(x,16));}
function profile(files,engine){
 if(engine!=='pokeemerald'||!files.has(PATH)||!files.has('include/constants/global.h')||!files.has('Makefile'))return null;
 const flags=sourceText(files.get('include/constants/global.h')).replaceAll('\r\n','\n'),mk=sourceText(files.get('Makefile'));
 if(!/#elif defined\(POKEMON_HNS\)\n[ \t]*#define GAME_VERSION \(VERSION_EMERALD\)\n[ \t]*#define IS_FRLG 0\n[ \t]*#define IS_HNS 1/.test(flags)||!mk.includes('POKEMON_HNS'))return null;
 let code=sourceText(files.get(PATH)).replaceAll('\r\n','\n');
 // Exact stock source is required; future native packs may be replaced only
 // when their owned block and hook can be removed to that same reviewed base.
 let enabled=false;
 if(code.includes(BEGIN)){
  const start=code.indexOf(BEGIN),end=code.indexOf(END);
  if(start<0||end<start||code.indexOf(BEGIN,start+BEGIN.length)!==-1||code.indexOf(END,end+END.length)!==-1)return null;
  const owned=code.slice(start,end+END.length);
  try { if(block(importedPack(owned))!==owned)return null; } catch{return null;}
  const clean=code.slice(0,start)+code.slice(end+END.length);
  if(clean.split(ANCHOR+ENTRY).length!==2)return null;
  code=clean.replace(ANCHOR+ENTRY,ANCHOR);enabled=true;
 }
 if(crc32(sourceBytes(code))!==CRC||code.split(ANCHOR).length!==2)return null;
 return {code,enabled};
}
export const inspectNativeTitle=(files,engine)=>profile(files,engine);
export function validateNativeTitle(settings){
 const p=settings.nativeTitle;if(p===undefined)return;
 if(!p||p.version!==1||!Object.keys(p).every(k=>['version','label','bg','map','bgPal','objPal','frames'].includes(k))||typeof p.label!=='string'||p.label.length>100||!Array.isArray(p.frames)||p.frames.length!==3)throw Error('Invalid native title pack.');
 const bg=bytes(p.bg),map=bytes(p.map,2048),bgPal=bytes(p.bgPal,32),objPal=bytes(p.objPal,32);if(bg.length%32||bg.length<32||bg.length>16384||bg.slice(0,32).some(Boolean))throw Error('Title BG requires a blank first tile and 1–512 4bpp tiles.');
 for(let i=0;i<map.length;i+=2){const entry=map[i]|(map[i+1]<<8);if(entry>=0x1000||(entry&1023)>=bg.length/32)throw Error('Title tilemap references an unavailable tile or palette bank.');}
 for(const pal of [bgPal,objPal])for(let i=1;i<pal.length;i+=2)if(pal[i]&128)throw Error('Title palettes must contain 16 BGR555 colours.');
 for(const frame of p.frames){if(!Array.isArray(frame)||frame.length!==6)throw Error('Each title portrait needs six object parts.');frame.forEach((part,i)=>bytes(part,sizes[i]));}
}
// Generic canonical pack: Title.4bpp, Title.map, Title.gbapal,
// Portrait.gbapal and Frame{0..2}-{0..5}.4bpp. The same reviewed
// assets may also be imported directly from a layered R16 companion ZIP.
// No scripts, audio, video or executable content from the archive is used.
export function nativeTitleFromFiles(entries,label='Title pack'){
 const companion=entries.has('Addon/BG/Title.4bpp');
 const get=n=>{const b=entries.get(n);if(!(b instanceof Uint8Array))throw Error('Missing title pack file: '+n);return hex(b);};
 const b=companion?'Addon/BG/':'',root=companion?'R16/':'';
 const p={version:1,label:String(label).slice(0,100),bg:get(b+'Title.4bpp'),map:get(b+'Title.map'),bgPal:get(b+'Title.gbapal'),objPal:get(companion?root+'Pikachu.gbapal':'Portrait.gbapal'),frames:Array.from({length:3},(_,f)=>Array.from({length:6},(_,i)=>get(companion?root+'Objects/Menu'+f+'-'+i+'.4bpp':'Frame'+f+'-'+i+'.4bpp')))};
 validateNativeTitle({nativeTitle:p});return p;
}
const array=(name,hexstr)=>'static const u16 '+name+'[] = {\n'+Array.from(bytes(hexstr)).reduce((a,n,i)=>{if(!(i&1))a.push('0x'+hexstr.slice(2*i+2,2*i+4)+hexstr.slice(2*i,2*i+2));return a;},[]).map((n,i)=>n+(i%12===11?',\n':', ')).join('')+'\n};\n';
function block(p){
 const data=[array('sPBTitleBg',p.bg),array('sPBTitleMap',p.map),array('sPBTitleBgPal',p.bgPal),array('sPBTitleObjPal',p.objPal),...p.frames.map((f,i)=>array('sPBTitleFrame'+i,f.join('')))].join('\n');
 return BEGIN+'#if IS_HNS\n'+data+`
static u16 sPBTitleTimer;
static void PBTitleVBlank(void)
{
    LoadOam();
    TransferPlttBuffer();
}
static void PBTitlePose(u32 frame)
{
    static const u16 x[] = {56, 120, 56, 88, 120, 152};
    static const u16 y[] = {82, 82, 146, 146, 146, 146};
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
{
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
        if (++sPBTitleTimer >= 60)
            sPBTitleTimer = 0;
        PBTitlePose(sPBTitleTimer / 20);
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
    SetGpuReg(REG_OFFSET_BG0CNT, BGCNT_PRIORITY(1) | BGCNT_CHARBASE(0) | BGCNT_SCREENBASE(31) | BGCNT_16COLOR | BGCNT_TXT256x256);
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
    LoadPalette(sPBTitleBgPal, BG_PLTT_ID(0), PLTT_SIZE_4BPP);
    LoadPalette(sPBTitleObjPal, OBJ_PLTT_ID(0), PLTT_SIZE_4BPP);
    // Transparent BG tile zero is the white title backdrop.
    const u16 white = RGB_WHITE;
    LoadPalette(&white, BG_PLTT_ID(0), sizeof(white));
    gMain.oamLoadDisabled = FALSE;
    sPBTitleTimer = 0;
    PBTitlePose(0);
    BeginNormalPaletteFade(PALETTES_ALL, 0, 16, 0, RGB_WHITEALPHA);
    LoadOam();
    TransferPlttBuffer();
    SetVBlankCallback(PBTitleVBlank);
    EnableInterrupts(INTR_FLAG_VBLANK);
    SetGpuReg(REG_OFFSET_DISPCNT, DISPCNT_MODE_0 | DISPCNT_BG0_ON | DISPCNT_OBJ_ON | DISPCNT_OBJ_1D_MAP);
    // Preserve the imported engine's title music selection; no pack audio loaded.
    m4aSongNumStart(MUS_HG_TITLE, FlagGet(FLAG_SYS_GBS_ENABLED));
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
 const p={version:1,label:'Imported title',bg:read('sPBTitleBg'),map:read('sPBTitleMap'),bgPal:read('sPBTitleBgPal'),objPal:read('sPBTitleObjPal'),frames:Array.from({length:3},(_,i)=>{const raw=read('sPBTitleFrame'+i);let at=0;return sizes.map(n=>{const part=raw.slice(at,at+n*2);at+=n*2;return part;});})};
 validateNativeTitle({nativeTitle:p}); return p;
}
export function applyNativeTitle(original,files,engine,settings){
 if(settings.nativeTitle===undefined)return files;
 validateNativeTitle(settings);
 const prior=profile(original,engine),current=profile(files,engine);
 if(!prior||!current||prior.code!==current.code||!original.get(PATH).every((v,i)=>files.get(PATH)[i]===v)||original.get(PATH).length!==files.get(PATH).length)throw Error('Native title import requires the reviewed Heart & Soul title source without concurrent title edits.');
 const code=prior.code.replace(ANCHOR,block(settings.nativeTitle)+ANCHOR+ENTRY);
 const out=new Map(files);out.set(PATH,sourceBytes(code));return out;
}
