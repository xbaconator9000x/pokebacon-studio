import {sourceBytes,sourceText} from './source-archive.js';
import {crc32} from './zip.js';
const PATH='src/intro_hns.c',CRC=0x4582d777;
const ANCHOR='void CB2_SetUpIntroHns(void)\n{',ENTRY='\n    PBInitNativeIntro();\n    return;\n';
const BEGIN='/* POKEBACON_NATIVE_INTRO_BEGIN */\n',END='/* POKEBACON_NATIVE_INTRO_END */\n';
export const NATIVE_INTRO_MAX=180;
const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
const legalSizes=new Map(['8x8','16x16','32x32','64x64','16x8','32x8','32x16','64x32','8x16','8x32','16x32','32x64'].map((s,i)=>[s,[Math.floor(i/4),i%4]]));
function bytes(s,len){if(typeof s!=='string'||s.length%2||s.length>65536||!/^([0-9a-f]{2})+$/.test(s)||len!==undefined&&s.length!==len*2)throw Error('Invalid intro asset bytes.');return Uint8Array.from(s.match(/../g),x=>parseInt(x,16));}
const idOK=s=>typeof s==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(s);
const fit=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
function profile(files,engine){
 if(engine!=='pokeemerald'||!files.has(PATH)||!files.has('include/constants/global.h')||!files.has('Makefile'))return null;
 const flags=sourceText(files.get('include/constants/global.h')).replaceAll('\r\n','\n'),mk=sourceText(files.get('Makefile'));
 if(!/#elif defined\(POKEMON_HNS\)\n[ \t]*#define GAME_VERSION \(VERSION_EMERALD\)\n[ \t]*#define IS_FRLG 0\n[ \t]*#define IS_HNS 1/.test(flags)||!mk.includes('POKEMON_HNS'))return null;
 let code=sourceText(files.get(PATH)).replaceAll('\r\n','\n'),enabled=false;
 if(code.includes(BEGIN)){
  const start=code.indexOf(BEGIN),end=code.indexOf(END);
  if(end<start||code.indexOf(BEGIN,start+BEGIN.length)!==-1||code.indexOf(END,end+END.length)!==-1)return null;
  const owned=code.slice(start,end+END.length);
  try{const m=owned.match(/^\/\* POKEBACON_NATIVE_INTRO_BEGIN \*\/\n\/\* PB_INTRO_MANIFEST ([^\n]+) \*\/\n/);if(!m||block(JSON.parse(m[1]))!==owned)return null;}catch{return null;}
  const clean=code.slice(0,start)+code.slice(end+END.length);
  if(clean.split(ANCHOR+ENTRY).length!==2)return null;
  code=clean.replace(ANCHOR+ENTRY,ANCHOR);enabled=true;
 }
 if(crc32(sourceBytes(code))!==CRC||code.split(ANCHOR).length!==2)return null;
 return {code,enabled};
}
export const inspectNativeIntro=(files,engine)=>profile(files,engine);
function validate(p){
 if(!p||p.version!==1||typeof p.label!=='string'||p.label.length>100||!Object.keys(p).every(k=>['version','label','assets','frames'].includes(k))||!Array.isArray(p.assets)||p.assets.length<1||p.assets.length>48||!Array.isArray(p.frames)||!fit(p.frames.length,1,NATIVE_INTRO_MAX))throw Error('Invalid native intro prefix.');
 const assets=new Map();let bg=0,objBytes=0;const palettes=new Set();
 for(const a of p.assets){
  if(!a||!idOK(a.id)||assets.has(a.id)||!Object.keys(a).every(k=>['id','kind','width','height','tiles','pal','map'].includes(k)))throw Error('Invalid/duplicate intro asset.');
  const data=bytes(a.tiles),pal=bytes(a.pal,32);for(let i=1;i<pal.length;i+=2)if(pal[i]&128)throw Error('Intro palettes must be BGR555.');
  if(a.kind==='bg'){
   if(++bg>1||a.width!==240||a.height!==160||data.length%32||data.length>16384||data.slice(0,32).some(Boolean))throw Error('This intro prefix supports one fixed 240 × 160 4bpp BG with blank tile zero.');
   const map=bytes(a.map,2048);for(let i=0;i<map.length;i+=2){const e=map[i]|map[i+1]<<8;if(e>=0x1000||(e&1023)>=data.length/32)throw Error('Intro BG map references an unavailable tile or palette.');}
  }else if(a.kind==='obj'){
   if(a.map!==undefined||!legalSizes.has(a.width+'x'+a.height)||data.length!==a.width*a.height/2)throw Error('Intro OBJ must be a supported GBA 4bpp hardware sprite size.');
   objBytes+=data.length;palettes.add(a.pal);
  }else throw Error('Unknown intro asset kind.');
  assets.set(a.id,a);
 }
 if(objBytes>32768||palettes.size>16)throw Error('Intro prefix exceeds OBJ tile memory or palette banks.');
 for(const f of p.frames){
  if(!f||typeof f.bars!=='boolean'||!Object.keys(f).every(k=>['bars','ops'].includes(k))||!Array.isArray(f.ops)||f.ops.length>32)throw Error('Invalid intro frame.');
  const scan=new Array(160).fill(0);let seenBg=false;
  for(let i=0;i<f.ops.length;i++){
   const op=f.ops[i];if(!Array.isArray(op)||op.length!==4||!assets.has(op[0])||!fit(op[1],-512,512)||!fit(op[2],-512,512)||![0,1].includes(op[3]))throw Error('Invalid storyboard draw operation.');
   const a=assets.get(op[0]),x=op[1],y=op[2];if(a.kind==='bg'){
    if(seenBg||i!==0||x!==0||y!==0||op[3])throw Error('This prefix supports only a fixed background behind objects.');seenBg=true;
   }else if(x+a.width>0&&x<240){for(let row=Math.max(0,y);row<Math.min(160,y+a.height);row++)if((scan[row]+=a.width)>512)throw Error('Intro frame exceeds reviewed OBJ scanline budget.');}
  }
 }
 return assets;
}
export function validateNativeIntro(settings){if(settings.nativeIntro!==undefined)validate(settings.nativeIntro);}
const get=(files,n)=>{const b=files.get(n);if(!(b instanceof Uint8Array))throw Error('Missing storyboard asset: '+n);return hex(b);};
const pathOK=s=>typeof s==='string'&&s.length<=200&&!s.startsWith('/')&&!s.includes('\\')&&!s.split('/').some(x=>!x||x==='.'||x==='..');
export function nativeIntroFromFiles(files,count,label='Intro graphics'){
 if(!fit(count,1,NATIVE_INTRO_MAX))throw Error('Choose 1–180 storyboard frames.');
 const companion=files.has('Addon/sequence.json'),raw=JSON.parse(sourceText(files.get(companion?'Addon/sequence.json':'storyboard.json')||new Uint8Array()));
 const rows=companion?raw:raw.frames;
 if(!Array.isArray(rows)||rows.length<count)throw Error('The storyboard is shorter than the requested prefix.');
 const assets=new Map(),defs=companion?null:new Map(Array.isArray(raw.assets)?raw.assets.map(a=>[a.id,a]):[]);
 if(!companion&&(raw.version!==1||!Array.isArray(raw.assets)||defs.size!==raw.assets.length))throw Error('Invalid storyboard manifest.');
 function asset(id){
  if(assets.has(id))return;
  let a;
  if(companion){
   if(id==='Studio')a={id,kind:'bg',width:240,height:160,tiles:get(files,'Addon/BG/Studio.4bpp'),pal:get(files,'Addon/BG/Studio.gbapal'),map:get(files,'Addon/BG/Studio.map')};
   else if(/^(Star|Glint[0-3]|Streak[01])$/.test(id)){
    const w=id==='Star'?16:id.startsWith('Streak')?32:8,h=id==='Star'?16:8;
    a={id,kind:'obj',width:w,height:h,tiles:get(files,'Addon/OBJ/'+id+'.4bpp'),pal:get(files,'Addon/OBJ/'+id+'.gbapal')};
   }else if(/^(Ink[0-2]|Kick0|Red[0-2])$/.test(id))a={id,kind:'obj',width:64,height:64,tiles:get(files,'R16/Opening/'+id+'.4bpp'),pal:get(files,'R16/Opening/Opening.gbapal')};
   else throw Error('The requested prefix includes a scene that this runner does not support: '+id);
  }else{
   const d=defs.get(id);if(!d||![d.tiles,d.pal,...(d.kind==='bg'?[d.map]:[])].every(pathOK))throw Error('Unknown or unsafe storyboard asset.');
   a={id,kind:d.kind,width:d.width,height:d.height,tiles:get(files,d.tiles),pal:get(files,d.pal),...(d.kind==='bg'?{map:get(files,d.map)}:{})};
  }
  assets.set(id,a);
 }
 const frames=rows.slice(0,count).map((f,i)=>{
  if(!f||typeof f.bars!=='boolean'||!Array.isArray(f.ops)||f.ops.length>32||companion&&f.frame!==i)throw Error('Invalid storyboard frame '+i);
  const ops=[];
  for(const op of f.ops){
   if(!Array.isArray(op)||op.length!==4||!idOK(op[0])||!fit(op[1],-512,512)||!fit(op[2],-512,512)||![0,1].includes(op[3]))throw Error('Invalid storyboard operation at frame '+i);
   if(companion&&op[0]==='Streak'){
    const [id,x,y,flip]=op;for(let j=0;j<2;j++){const part='Streak'+(flip?1-j:j);asset(part);ops.push([part,x+j*32,y,flip]);}
   }else{asset(op[0]);ops.push(op);}
  }
  return {bars:f.bars,ops};
 });
 const p={version:1,label:String(label).slice(0,100),assets:[...assets.values()],frames};validate(p);return p;
}
const array=(name,str)=>'static const u16 '+name+'[] = {\n'+Array.from(bytes(str)).reduce((a,n,i)=>{if(!(i&1))a.push('0x'+str.slice(2*i+2,2*i+4)+str.slice(2*i,2*i+2));return a;},[]).map((n,i)=>n+(i%12===11?',\n':', ')).join('')+'\n};\n';
function block(input){
 const p={...input,label:'Imported intro'},assets=validate(p),objs=p.assets.filter(a=>a.kind==='obj'),bg=p.assets.find(a=>a.kind==='bg');
 const palettes=[...new Set(objs.map(a=>a.pal))],tileIndex=new Map();let tile=0;
 for(const a of objs){tileIndex.set(a.id,tile);tile+=a.tiles.length/64;}
 const oam=[],frames=[];
 for(const f of p.frames){
  const start=oam.length;
  for(const [id,x,y,flip] of f.ops.slice().reverse()){
   const a=assets.get(id);if(a.kind!=='obj'||x+a.width<=0||x>=240||y+a.height<=0||y>=160)continue;
   const [shape,size]=legalSizes.get(a.width+'x'+a.height);
   oam.push([(y&255)|(shape<<14),(x&511)|(flip<<12)|(size<<14),tileIndex.get(id)|(palettes.indexOf(a.pal)<<12),0]);
  }
  frames.push([start,oam.length-start,(f.bars?1:0)|(f.ops.some(op=>assets.get(op[0]).kind==='bg')?2:0)]);
 }
 const data=[array('sPBIntroBg',bg?.tiles||'00'.repeat(32)),array('sPBIntroMap',bg?.map||'00'.repeat(2048)),array('sPBIntroBgPal',bg?.pal||'00'.repeat(32)),array('sPBIntroObj',objs.map(a=>a.tiles).join('')||'00'.repeat(32)),array('sPBIntroObjPal',palettes.join('')||'00'.repeat(32))].join('\n');
 return BEGIN+'/* PB_INTRO_MANIFEST '+JSON.stringify(p)+' */\n'+data+
 'static const u16 sPBIntroObjects[][4] = {\n'+(oam.length?oam:[[0,0,0,0]]).map(x=>'    {'+x.join(', ')+'},').join('\n')+'\n};\n'+
 'static const u16 sPBIntroFrames[][3] = {\n'+frames.map(x=>'    {'+x.join(', ')+'},').join('\n')+'\n};\n'+`
static u16 sPBIntroFrame;
static u32 sPBIntroPhase;
static void PBIntroVBlank(void)
{
    LoadOam();
    TransferPlttBuffer();
}
static void PBIntroDraw(void)
{
    const u16 *frame = sPBIntroFrames[sPBIntroFrame];
    u16 backdrop = (frame[2] & 1) ? RGB(3,3,6) : RGB_WHITE;
    LoadPalette(&backdrop, BG_PLTT_ID(0), sizeof(backdrop));
    ResetOamRange(0, 128);
    if (frame[1])
        CpuCopy16(sPBIntroObjects[frame[0]], gMain.oamBuffer, frame[1] * 8);
    SetGpuReg(REG_OFFSET_DISPCNT, DISPCNT_MODE_0 | DISPCNT_BG1_ON | DISPCNT_OBJ_ON | DISPCNT_OBJ_1D_MAP
        | ((frame[2] & 1) ? DISPCNT_WIN0_ON : 0)
        | ((frame[2] & 2) ? DISPCNT_BG0_ON : 0));
}
static void PBIntroEnd(void)
{
    SetVBlankCallback(NULL);
    SetHBlankCallback(NULL);
    SetGpuReg(REG_OFFSET_DISPCNT, DISPCNT_FORCED_BLANK);
    SetMainCallback2(CB2_InitTitleScreen);
}
static void PBIntroMain(void)
{
    if (JOY_NEW(A_BUTTON | START_BUTTON | SELECT_BUTTON))
    {
        PBIntroEnd();
        return;
    }
    // Exact 20 fps elapsed phase: 280896 master cycles per GBA frame.
    sPBIntroPhase += 20 * 280896;
    if (sPBIntroPhase >= 16777216)
    {
        sPBIntroPhase -= 16777216;
        if (++sPBIntroFrame >= ARRAY_COUNT(sPBIntroFrames))
        {
            PBIntroEnd();
            return;
        }
        PBIntroDraw();
    }
}
static void PBInitNativeIntro(void)
{
    SetVBlankCallback(NULL);
    SetHBlankCallback(NULL);
    REG_DISPCNT = DISPCNT_FORCED_BLANK;
    ScanlineEffect_Stop();
    ResetTasks();
    ResetSpriteData();
    FreeAllSpritePalettes();
    ResetPaletteFade();
    ResetTempTileDataBuffers();
    SetGpuReg(REG_OFFSET_BLDCNT, 0);
    SetGpuReg(REG_OFFSET_BLDALPHA, 0);
    SetGpuReg(REG_OFFSET_BLDY, 0);
    SetGpuReg(REG_OFFSET_BG0HOFS, 0);
    SetGpuReg(REG_OFFSET_BG0VOFS, 0);
    SetGpuReg(REG_OFFSET_BG1HOFS, 0);
    SetGpuReg(REG_OFFSET_BG1VOFS, 0);
    SetGpuReg(REG_OFFSET_BG0CNT, BGCNT_PRIORITY(1) | BGCNT_CHARBASE(0) | BGCNT_SCREENBASE(30) | BGCNT_16COLOR | BGCNT_TXT256x256);
    SetGpuReg(REG_OFFSET_BG1CNT, BGCNT_PRIORITY(2) | BGCNT_CHARBASE(1) | BGCNT_SCREENBASE(31) | BGCNT_16COLOR | BGCNT_TXT256x256);
    SetGpuReg(REG_OFFSET_WIN0H, WIN_RANGE(0, 240));
    SetGpuReg(REG_OFFSET_WIN0V, WIN_RANGE(32, 128));
    SetGpuReg(REG_OFFSET_WININ, WININ_WIN0_BG0 | WININ_WIN0_BG1 | WININ_WIN0_OBJ);
    SetGpuReg(REG_OFFSET_WINOUT, 0);
    DmaFill16(3, 0, (void *)VRAM, VRAM_SIZE);
    DmaFill16(3, 0, (void *)PLTT, PLTT_SIZE);
    DmaCopy16(3, sPBIntroBg, (void *)BG_CHAR_ADDR(0), sizeof(sPBIntroBg));
    DmaCopy16(3, sPBIntroMap, (void *)BG_SCREEN_ADDR(30), sizeof(sPBIntroMap));
    DmaCopy16(3, sPBIntroObj, (void *)OBJ_VRAM0, sizeof(sPBIntroObj));
    // A separate opaque white BG underneath art/OBJ preserves the exact
    // white centre while window-clipped pixels show the dark backdrop.
    DmaFill16(3, 0x1111, (void *)BG_CHAR_ADDR(1), 32);
    DmaFill16(3, 0xF000, (void *)BG_SCREEN_ADDR(31), BG_SCREEN_SIZE);
    LoadPalette(sPBIntroBgPal, BG_PLTT_ID(0), PLTT_SIZE_4BPP);
    const u16 white = RGB_WHITE;
    LoadPalette(&white, BG_PLTT_ID(15) + 1, sizeof(white));
    LoadPalette(sPBIntroObjPal, OBJ_PLTT_ID(0), sizeof(sPBIntroObjPal));
    gMain.oamLoadDisabled = FALSE;
    sPBIntroFrame = 0;
    sPBIntroPhase = 0;
    PBIntroDraw();
    LoadOam();
    TransferPlttBuffer();
    SetVBlankCallback(PBIntroVBlank);
    EnableInterrupts(INTR_FLAG_VBLANK);
    SetMainCallback2(PBIntroMain);
}
`+END;
}
export function applyNativeIntro(original,files,engine,settings){
 if(settings.nativeIntro===undefined)return files;
 validateNativeIntro(settings);
 const prior=profile(original,engine),current=profile(files,engine);
 if(!prior||!current||prior.code!==current.code||original.get(PATH).length!==files.get(PATH).length||!original.get(PATH).every((v,i)=>files.get(PATH)[i]===v))throw Error('Native intro requires the reviewed Heart & Soul source without concurrent intro edits.');
 const out=new Map(files);out.set(PATH,sourceBytes(prior.code.replace(ANCHOR,block(settings.nativeIntro)+ANCHOR+ENTRY)));return out;
}
