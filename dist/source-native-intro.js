import {sourceBytes,sourceText} from './source-archive.js';
import {inspectNativeTitle,reviewNativeCryCue,reviewNativeTitleHandoff} from './source-native-title.js';
import {crc32} from './zip.js';
import {readWAV} from './pcm-sample.js';
import {sourceMusicOutputDirectory,sourceSongSlots} from './source-assets.js';
import {inspectNativeIntro as legacyInspect,validateNativeIntro as legacyValidate,applyNativeIntro as legacyApply} from './source-native-intro-prefix.js';
const PATH='src/intro_hns.c',ANCHOR='void CB2_SetUpIntroHns(void)\n{',ENTRY='\n    PBInitNativeIntroV2();\n    return;\n';
const BEGIN='/* POKEBACON_NATIVE_INTRO_V2_BEGIN */\n',END='/* POKEBACON_NATIVE_INTRO_V2_END */\n';
const MUSIC_BOOT_ON='        m4aSongNumStart(MUS_HG_INTRO, FlagGet(FLAG_SYS_GBS_ENABLED));',MUSIC_BOOT_OFF='        /* Native storyboard starts the imported song at its own cue. */';
export const NATIVE_INTRO_MAX=540;
const legalSizes=new Map(['8x8','16x16','32x32','64x64','16x8','32x8','32x16','64x32','8x16','8x32','16x32','32x64'].map((s,i)=>[s,[Math.floor(i/4),i%4]]));
const idOK=s=>typeof s==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(s),fit=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
const pathOK=s=>typeof s==='string'&&s.length<=200&&!s.startsWith('/')&&!s.includes('\\')&&!s.split('/').some(x=>!x||x==='.'||x==='..');
const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
function bytes(s,len){if(typeof s!=='string'||s.length%2||s.length>65536||!/^([0-9a-f]{2})+$/.test(s)||len!==undefined&&s.length!==len*2)throw Error('Invalid intro asset bytes.');return Uint8Array.from(s.match(/../g),x=>parseInt(x,16));}
const rgb=(r,g,b)=>(r>>3)|((g>>3)<<5)|((b>>3)<<10),WHITE=32767,DARK=rgb(25,24,49);
function profile(files,engine){
 const legacy=legacyInspect(files,engine);if(legacy)return {...legacy,version:1};
 if(engine!=='pokeemerald'||!files.has(PATH))return null;
 const code=sourceText(files.get(PATH)).replaceAll('\r\n','\n'),start=code.indexOf(BEGIN),end=code.indexOf(END);
 if(start<0||end<start||code.indexOf(BEGIN,start+BEGIN.length)!==-1||code.indexOf(END,end+END.length)!==-1)return null;
 const owned=code.slice(start,end+END.length);
 let manifest;try{const m=owned.match(/^\/\* POKEBACON_NATIVE_INTRO_V2_BEGIN \*\/\n\/\* PB_INTRO_MANIFEST ([^\n]+) \*\/\n/);if(!m)return null;manifest=JSON.parse(m[1]);if(block(manifest)!==owned)return null;}catch{return null;}
 let clean=code.slice(0,start)+code.slice(end+END.length);
 if(clean.split(ANCHOR+ENTRY).length!==2)return null;clean=clean.replace(ANCHOR+ENTRY,ANCHOR);
 if(manifest.musicCue){if(clean.split(MUSIC_BOOT_OFF).length!==2)return null;clean=clean.replace(MUSIC_BOOT_OFF,MUSIC_BOOT_ON);}
 const stock=new Map(files);stock.set(PATH,sourceBytes(clean));const reviewed=legacyInspect(stock,engine);
 return reviewed&&!reviewed.enabled?{code:clean,enabled:true,version:2,introPack:manifest}:null;
}
export const inspectNativeIntro=(files,engine)=>profile(files,engine);
function checkFrame(f,assets){
 if(!f||typeof f.bars!=='boolean'||!fit(f.matte,0,32767)||!fit(f.outside,0,32767)||!Object.keys(f).every(k=>['bars','matte','outside','ops'].includes(k))||!Array.isArray(f.ops)||f.ops.length>48)throw Error('Invalid intro frame.');
 const raw=f.ops;
 for(const op of raw)if(!Array.isArray(op)||op.length!==4||!assets.has(op[0])||!fit(op[1],-512,512)||!fit(op[2],-512,512)||![0,1].includes(op[3]))throw Error('Invalid storyboard draw operation.');
 let at=0,back=null,front=null;
 const bgAt=i=>i<raw.length&&assets.get(raw[i][0]).kind==='bg';
 function layer(op,repeat){
  const a=assets.get(op[0]);if(op[3]||!fit(op[1],-256,256)||!fit(op[2],-256,256))throw Error('Unsupported background position or flip.');
  return {id:op[0],x:op[1],y:op[2],repeat};
 }
 if(bgAt(0)){
  const a=raw[0],b=raw[1];let repeated=false;
  if(bgAt(1)&&a[0]===b[0]&&a[3]===0&&b[3]===0&&a[2]===0&&b[2]===0&&assets.get(a[0]).width===256&&assets.get(a[0]).height===256&&b[1]-a[1]===256&&fit(a[1],-256,0)){repeated=true;at=2;}
  else at=1;
  back=layer(a,repeated);
 }
 const objects=[];const scan=new Array(160).fill(0),used=new Set();
 for(;at<raw.length;at++){
  const op=raw[at],a=assets.get(op[0]),x=op[1],y=op[2];
  if(a.kind==='bg'){
   if(front||at!==raw.length-1)throw Error('Use at most one foreground background after your objects.');
   front=layer(op,false);continue;
  }
  if(x+a.width<=0||x>=240||y+a.height<=0||y>=160)continue;
  for(let row=Math.max(0,y);row<Math.min(160,y+a.height);row++)if((scan[row]+=a.width)>512)throw Error('Intro frame exceeds reviewed OBJ scanline budget.');
  objects.push(op);used.add(op[0]);
 }
 if(objects.length>48)throw Error('Too many intro objects.');
 let objBytes=0;const pals=new Set();for(const id of used){const a=assets.get(id);objBytes+=a.tiles.length/2;pals.add(a.pal);}
 const wide=back&&assets.get(back.id).bpp===8;
 if((front&&assets.get(front.id).bpp===8)||(wide&&front))throw Error('An 8bpp background must be the only BG layer in its frame.');
 const bgBytes=[back,front].filter(Boolean).reduce((n,b)=>n+assets.get(b.id).tiles.length/2+2048,0);
 if(objBytes>32768||pals.size>16||objBytes+bgBytes>24576)throw Error('This frame exceeds reviewed native VRAM/palette upload budget.');
 return {back,front,objects,used:[...used],wide};
}
function validate(p){
 if(!p||p.version!==2||typeof p.label!=='string'||p.label.length>100||!Object.keys(p).every(k=>['version','label','assets','frames','cue','musicCue','logoCue','titleCue','voiceCue','handoffVBlank'].includes(k))||!Array.isArray(p.assets)||p.assets.length>128||!Array.isArray(p.frames)||!fit(p.frames.length,1,NATIVE_INTRO_MAX))throw Error('Invalid native storyboard.');
 if(p.cue!==undefined&&(!p.cue||!Object.keys(p.cue).every(k=>['frame','species'].includes(k))||!fit(p.cue.frame,0,p.frames.length-1)||typeof p.cue.species!=='string'||!/^SPECIES_[A-Z0-9_]+$/.test(p.cue.species)||p.cue.species.length>90))throw Error('Invalid optional existing cry cue.');
 if(p.musicCue!==undefined&&(!p.musicCue||!Object.keys(p.musicCue).every(k=>['frame','slot'].includes(k))||!fit(p.musicCue.frame,0,p.frames.length-1)||p.musicCue.slot!=='MUS_HG_INTRO'))throw Error('Invalid opening music cue; choose the reviewed native opening slot.');
 if(p.logoCue!==undefined&&(!p.logoCue||!Object.keys(p.logoCue).every(k=>['frame','slot'].includes(k))||!fit(p.logoCue.frame,0,p.frames.length-1)||p.logoCue.slot!=='MUS_RG_GAME_FREAK'||(p.musicCue&&p.logoCue.frame>=p.musicCue.frame)))throw Error('Invalid logo music cue.');
 if(p.titleCue!==undefined&&(!p.titleCue||!Object.keys(p.titleCue).every(k=>['frame','slot'].includes(k))||!fit(p.titleCue.frame,0,p.frames.length-1)||p.titleCue.slot!=='MUS_HG_TITLE'||!p.musicCue||p.titleCue.frame<=p.musicCue.frame))throw Error('Title music cue requires the reviewed title slot after opening music.');
 if(p.handoffVBlank!==undefined&&(p.handoffVBlank!==true||!p.titleCue))throw Error('VBlank handoff requires a reviewed title music cue.');
 if(p.voiceCue!==undefined){const v=p.voiceCue;if(!v||!Object.keys(v).every(k=>['frame','rate','pcm'].includes(k))||!fit(v.frame,0,p.frames.length-1)||v.rate!==10512||!p.titleCue||v.frame===p.titleCue.frame||p.cue||bytes(v.pcm).length>31536||(v.frame<p.titleCue.frame&&v.frame+Math.ceil(bytes(v.pcm).length*20/v.rate)+1>p.titleCue.frame))throw Error('Distinct voice/effects require bounded mono PCM, non-overlap before title music, or a cue after title music, and no concurrent species cry.');}

 const assets=new Map();let total=0;
 for(const a of p.assets){
  if(!a||!idOK(a.id)||assets.has(a.id)||!Object.keys(a).every(k=>['id','kind','width','height','tiles','pal','map','bpp'].includes(k)))throw Error('Invalid or duplicate storyboard asset.');
  if(a.bpp!==undefined&&(a.kind!=='bg'||a.bpp!==8))throw Error('Only background assets may declare 8bpp.');
  const unit=a.bpp===8?64:32,data=bytes(a.tiles),pal=bytes(a.pal,a.bpp===8?512:32);total+=data.length+pal.length;for(let i=1;i<pal.length;i+=2)if(pal[i]&128)throw Error('Intro palettes must be BGR555.');
  if(a.kind==='bg'){
   if(!fit(a.width,8,256)||!fit(a.height,8,256)||a.width%8||a.height%8||data.length%unit||data.length>16384||data.slice(0,unit).some(Boolean)||(a.bpp===8&&data.includes(241)))throw Error('Background requires indexed tiles, blank tile zero, width and height up to 256; 8bpp reserves index 241 for the matte.');
   const m=bytes(a.map,2048);total+=m.length;
   for(let i=0;i<m.length;i+=2){const e=m[i]|m[i+1]<<8,t=i/2;if(e>=0x1000||(e&1023)>=data.length/unit||((t%32>=a.width/8||Math.floor(t/32)>=a.height/8)&&(e&1023)!==0))throw Error('Background map references an unavailable tile, palette or nonblank padding.');}
  }else if(a.kind==='obj'){
   if(a.map!==undefined||!legalSizes.has(a.width+'x'+a.height)||data.length!==a.width*a.height/2)throw Error('Storyboard object must use a supported GBA 4bpp hardware sprite size.');
  }else throw Error('Unknown storyboard asset kind.');
  if(total>512*1024)throw Error('Storyboard graphics exceed the reviewed data budget.');
  assets.set(a.id,a);
 }
 const frames=p.frames.map(f=>checkFrame(f,assets));return {assets,frames};
}
export function validateNativeIntro(s){if(s.nativeIntro===undefined)return;if(s.nativeIntro.version===1)return legacyValidate(s);validate(s.nativeIntro);}
const get=(files,n)=>{const b=files.get(n);if(!(b instanceof Uint8Array))throw Error('Missing storyboard asset: '+n);return hex(b);};
export function nativeIntroFromFiles(files,count,label='Intro graphics'){
 if(!fit(count,1,NATIVE_INTRO_MAX))throw Error('Choose 1–540 storyboard frames.');
 const companion=files.has('Addon/sequence.json'),raw=JSON.parse(sourceText(files.get(companion?'Addon/sequence.json':'storyboard.json')||new Uint8Array()));
 const rows=companion?raw:raw.frames;
 if(!Array.isArray(rows)||rows.length<count)throw Error('The storyboard is shorter than the requested frame count.');
 const assets=new Map(),defs=companion?null:new Map(Array.isArray(raw.assets)?raw.assets.map(a=>[a.id,a]):[]);
 if(!companion&&(![1,2].includes(raw.version)||!Array.isArray(raw.assets)||defs.size!==raw.assets.length))throw Error('Invalid storyboard manifest.');
 function asset(id){
  if(assets.has(id))return;let a;
  if(companion){
   if(/^(Studio|Ocean|Sky|CloudBank|Bolt[0-2]|Credits|Wordmark|WithBubble)$/.test(id)){
    const root='Addon/BG/'+id,square=/^(Ocean|Sky|CloudBank)$/.test(id);
    a={id,kind:'bg',width:square?256:240,height:square?256:160,tiles:get(files,root+'.4bpp'),pal:get(files,root+'.gbapal'),map:get(files,root+'.map')};
   }else if(/^(Star|Glint[0-3]|Streak[01]|SeaGlint|Foam[0-3]|Balloon[12])$/.test(id)){
    const w=id==='Star'?16:id.startsWith('Streak')?32:/^(Foam|Balloon)/.test(id)?64:8,h=id==='Star'?16:id.startsWith('Foam')?32:id.startsWith('Balloon')?64:8;
    a={id,kind:'obj',width:w,height:h,tiles:get(files,'Addon/OBJ/'+id+'.4bpp'),pal:get(files,'Addon/OBJ/'+id+'.gbapal')};
   }else if(/^(Ink[0-2]|Kick0|Red[0-2]|Run[0-2]|Burst[01]|Surf[01]|Balloon0)$/.test(id)){
    const palette=id.startsWith('Surf')?'Surf':id.startsWith('Balloon')?'Balloon':'Opening';
    a={id,kind:'obj',width:64,height:64,tiles:get(files,'R16/Opening/'+id+'.4bpp'),pal:get(files,'R16/Opening/'+palette+'.gbapal')};
   }else if(/^(Charge[0-4]|Menu[0-2])_[0-5]$/.test(id)){
    const [name,n]=id.split('_'),i=Number(n);
    a={id,kind:'obj',width:i<2?64:32,height:i<2?64:16,tiles:get(files,'R16/Objects/'+name+'-'+i+'.4bpp'),pal:get(files,'R16/Pikachu.gbapal')};
   }else throw Error('Unsupported layered storyboard asset: '+id);
  }else{
   const d=defs.get(id);if(!d||![d.tiles,d.pal,...(d.kind==='bg'?[d.map]:[])].every(pathOK))throw Error('Unknown or unsafe storyboard asset.');
   a={id,kind:d.kind,width:d.width,height:d.height,...(d.bpp!==undefined?{bpp:d.bpp}:{}),tiles:get(files,d.tiles),pal:get(files,d.pal),...(d.kind==='bg'?{map:get(files,d.map)}:{})};
  }
  assets.set(id,a);
 }
 const frames=rows.slice(0,count).map((f,i)=>{
  if(!f||typeof f.bars!=='boolean'||!Array.isArray(f.ops)||f.ops.length>32||companion&&f.frame!==i)throw Error('Invalid storyboard frame '+i);
  const ops=[];
  for(const op of f.ops){
   if(!Array.isArray(op)||op.length!==4||!idOK(op[0])||!fit(op[1],-512,512)||!fit(op[2],-512,512)||![0,1].includes(op[3]))throw Error('Invalid storyboard operation at frame '+i);
   const [id,x,y,flip]=op;
   if(companion&&id==='Streak'){
    for(let j=0;j<2;j++){const part='Streak'+(flip?1-j:j);asset(part);ops.push([part,x+j*32,y,flip]);}
   }else if(companion&&/^(Charge[0-4]|Menu[0-2])$/.test(id)){
    const parts=[[0,0,64],[64,0,64],[0,64,32],[32,64,32],[64,64,32],[96,64,32]];
    parts.forEach(([px,py,w],j)=>{const part=id+'_'+j;asset(part);ops.push([part,x+(flip?128-px-w:px),y+py,flip]);});
   }else{asset(id);ops.push(op);}
  }
  let bars=f.bars,matte=f.matte??WHITE,outside=f.outside??(bars?DARK:matte);
  // The approved companion's sequence JSON records operations but not the
  // solid matte/fade colours. Decode its documented authored frame recipe,
  // without executing its preview JavaScript or using any media.
  if(companion&&f.scene==='burst'&&i>=401){matte=DARK;outside=DARK;}
  if(companion&&f.scene==='fade'&&i>=410&&i<424){bars=true;matte=WHITE;outside=rgb(255,255,Math.round(217+38*(i-410)/14));}
  return {bars,matte,outside,ops};
 });
 const cue=!companion?raw.cue:undefined,musicCue=!companion?raw.musicCue:undefined,logoCue=!companion?raw.logoCue:undefined,titleCue=!companion?raw.titleCue:undefined,voiceCue=!companion?raw.voiceCue:undefined;
 if(logoCue!==undefined&&(!logoCue||!Object.keys(logoCue).every(k=>['frame','slot'].includes(k))||!fit(logoCue.frame,0,rows.length-1)||logoCue.slot!=='MUS_RG_GAME_FREAK'))throw Error('Invalid logo music cue.');
 if(musicCue!==undefined&&(!musicCue||!Object.keys(musicCue).every(k=>['frame','slot'].includes(k))||!fit(musicCue.frame,0,rows.length-1)||musicCue.slot!=='MUS_HG_INTRO'))throw Error('Invalid opening music cue.');
 if(titleCue!==undefined&&(!titleCue||!Object.keys(titleCue).every(k=>['frame','slot'].includes(k))||!fit(titleCue.frame,0,rows.length-1)||titleCue.slot!=='MUS_HG_TITLE'||!musicCue||titleCue.frame<=musicCue.frame))throw Error('Invalid title music cue.');
 if(cue!==undefined&&(!cue||!Object.keys(cue).every(k=>['frame','species'].includes(k))||!fit(cue.frame,0,rows.length-1)||typeof cue.species!=='string'||!/^SPECIES_[A-Z0-9_]+$/.test(cue.species)||cue.species.length>90))throw Error('Invalid optional existing cry cue.');
 let declaredVoice;
 if(voiceCue!==undefined){if(!voiceCue||!Object.keys(voiceCue).every(k=>['frame','file'].includes(k))||!fit(voiceCue.frame,0,rows.length-1)||!pathOK(voiceCue.file)||!voiceCue.file.toLowerCase().endsWith('.wav'))throw Error('Badge voice requires an explicit safe WAV file and frame.');if(voiceCue.frame<count){const wav=readWAV(files.get(voiceCue.file));declaredVoice={frame:voiceCue.frame,rate:wav.rate,pcm:hex(wav.pcm)};}}
 const p={version:2,label:String(label).slice(0,100),assets:[...assets.values()],frames,...(cue!==undefined&&cue.frame<count?{cue}:{}),...(musicCue!==undefined&&musicCue.frame<count?{musicCue}:{}),...(logoCue!==undefined&&logoCue.frame<count?{logoCue}:{}),...(titleCue!==undefined&&titleCue.frame<count?{titleCue}:{}),...(declaredVoice?{voiceCue:declaredVoice}:{})};validate(p);return p;
}
const array=(name,str)=>'static const u16 '+name+'[] = {\n'+Array.from(bytes(str)).reduce((a,n,i)=>{if(!(i&1))a.push('0x'+str.slice(2*i+2,2*i+4)+str.slice(2*i,2*i+2));return a;},[]).map((n,i)=>n+(i%12===11?',\n':', ')).join('')+'\n};\n';
const maps=(a,bank)=>{const b=bytes(a.map);return hex(b.map((n,i)=>i%2&&a.bpp!==8?n|(bank<<4):n));};
function block(input){
 const p={...input,label:'Imported storyboard'},model=validate(p),ids=new Map(p.assets.map((a,i)=>[a.id,i])),wide=p.assets.some(a=>a.bpp===8),cue=p.cue,musicCue=p.musicCue,logoCue=p.logoCue,titleCue=p.titleCue,voiceCue=p.voiceCue;
 let data='';const refs=[];
 for(let i=0;i<p.assets.length;i++){
  const a=p.assets[i],n='sPBV2Asset'+i;data+=array(n+'Tiles',a.tiles)+array(n+'Pal',a.pal);
  if(a.kind==='bg')data+=array(n+'Map0',maps(a,0))+array(n+'Map1',maps(a,1));
  refs.push('{'+n+'Tiles, '+n+'Pal, '+(a.kind==='bg'?n+'Map0, '+n+'Map1':'NULL, NULL')+', sizeof('+n+'Tiles)}');
 }
 if(!refs.length)refs.push('{NULL, NULL, NULL, NULL, 0}');
 const plans=[],planKeys=new Map(),uploads=[],oams=[],frames=[];
 for(let i=0;i<p.frames.length;i++){
  const f=p.frames[i],m=model.frames[i],key=m.used.join('|');let plan=planKeys.get(key);
  if(plan===undefined){
   const first=uploads.length,pals=new Map(),placements=new Map();let tile=0;
   for(const id of m.used){
    const a=model.assets.get(id);if(!pals.has(a.pal))pals.set(a.pal,pals.size);
    placements.set(id,{tile,bank:pals.get(a.pal)});uploads.push([ids.get(id),tile,pals.get(a.pal)]);tile+=a.tiles.length/64;
   }
   plan=plans.length;plans.push({first,count:uploads.length-first,placements});planKeys.set(key,plan);
  }
  const start=oams.length,placements=plans[plan].placements;
  for(const [id,x,y,flip] of m.objects.slice().reverse()){
   const a=model.assets.get(id),[shape,size]=legalSizes.get(a.width+'x'+a.height),placed=placements.get(id);
   oams.push([(y&255)|(shape<<14),(x&511)|(flip<<12)|(size<<14),placed.tile|(1<<10)|(placed.bank<<12),0]);
  }
  const b=m.back,g=m.front;
  frames.push([start,oams.length-start,plan,b?ids.get(b.id):255,g?ids.get(g.id):255,b?(-b.x)&511:0,b?(-b.y)&511:0,g?(-g.x)&511:0,g?(-g.y)&511:0,f.matte,f.outside,(f.bars?1:0)|(b?.repeat?2:0)|(m.wide?4:0)]);
 }
 const row=(arr,n)=>arr.length?arr.map(x=>'    {'+x.join(', ')+'},').join('\n'):'    {'+Array(n).fill(0).join(', ')+'},';
 return BEGIN+'/* PB_INTRO_MANIFEST '+JSON.stringify(p)+' */\n'+data+`
struct PBV2Asset { const u16 *tiles, *pal, *map0, *map1; u16 bytes; };
static const struct PBV2Asset sPBV2Assets[] = {
`+refs.map(r=>'    '+r+',').join('\n')+`
};
static const u16 sPBV2Uploads[][3] = {
`+row(uploads,3)+`
};
static const u16 sPBV2Plans[][2] = {
`+row(plans.map(p=>[p.first,p.count]),2)+`
};
static const u16 sPBV2Objects[][4] = {
`+row(oams,4)+`
};
static const u16 sPBV2Frames[][12] = {
`+row(frames,12)+`
};
static u16 sPBV2Frame, sPBV2Displayed, sPBV2Plan, sPBV2Back, sPBV2Front;
static u32 sPBV2Phase;${cue?'\n#include "pokemon.h"\n#include "constants/species.h"\nstatic bool8 sPBV2CuePlayed, sPBV2CueStarted;':''}${musicCue?'\nstatic bool8 sPBV2MusicStarted;':''}${logoCue?'\nstatic bool8 sPBV2LogoStarted;':''}${titleCue?'\nstatic bool8 sPBV2TitleStarted;':''}${voiceCue?`\nstatic bool8 sPBV2VoiceStarted, sPBV2VoiceSeen;
static u16 sPBV2VoiceTicks;
static struct MusicPlayerInfo *sPBV2VoicePlayer;
static const struct {u16 type, status; u32 freq, loopStart, size; s8 data[${bytes(voiceCue.pcm).length}];} sPBV2VoiceWave = {0, 0, ${voiceCue.rate*1024}, 0, ${bytes(voiceCue.pcm).length}, {
${Array.from(bytes(voiceCue.pcm),x=>x<<24>>24).join(', ')}
}};
static const struct ToneData sPBV2VoiceTone = {0, 60, 0, 0, (struct WaveData *)&sPBV2VoiceWave, 255, 0, 255, 0};
static void PBV2VoiceStop(void)
{
    if (sPBV2VoicePlayer)
    {
        m4aMPlayStop(sPBV2VoicePlayer);
        sPBV2VoicePlayer = NULL;
        m4aMPlayVolumeControl(&gMPlayInfo_BGM, TRACKS_ALL, 256);
    }
}
static void PBV2VoiceStart(void)
{
    ${voiceCue.frame<titleCue.frame?'':'m4aMPlayVolumeControl(&gMPlayInfo_BGM, TRACKS_ALL, 32);'}
    SetPokemonCryVolume(CRY_VOLUME);
    SetPokemonCryPanpot(0);
    SetPokemonCryPitch(15360);
    SetPokemonCryLength(210);
    SetPokemonCryProgress(0);
    SetPokemonCryRelease(0);
    SetPokemonCryChorus(0);
    SetPokemonCryPriority(CRY_PRIORITY_NORMAL);
    sPBV2VoicePlayer = SetPokemonCryTone((struct ToneData *)&sPBV2VoiceTone);
    sPBV2VoiceTicks = 0;
    sPBV2VoiceSeen = FALSE;
}
`:''}
static void PBV2Draw(void)
{
    const u16 *f = sPBV2Frames[sPBV2Frame];
    if (sPBV2Plan != f[2])
    {
        const u16 *plan = sPBV2Plans[f[2]];
        for (u32 i = plan[0]; i < plan[0] + plan[1]; i++)
        {
            const u16 *u = sPBV2Uploads[i];
            const struct PBV2Asset *a = &sPBV2Assets[u[0]];
            DmaCopy16(3, a->tiles, (void *)(OBJ_VRAM0 + u[1] * 32), a->bytes);
            LoadPalette(a->pal, OBJ_PLTT_ID(u[2]), PLTT_SIZE_4BPP);
        }
        sPBV2Plan = f[2];
    }
    if (f[3] != 255 && sPBV2Back != f[3])
    {
        const struct PBV2Asset *a = &sPBV2Assets[f[3]];
        DmaCopy16(3, a->tiles, (void *)BG_CHAR_ADDR(0), a->bytes);
        DmaCopy16(3, a->map0, (void *)BG_SCREEN_ADDR(28), BG_SCREEN_SIZE);
        LoadPalette(a->pal, BG_PLTT_ID(0), ${wide?'(f[11] & 4) ? 512 : PLTT_SIZE_4BPP':'PLTT_SIZE_4BPP'});${wide?'\n        if (f[11] & 4) sPBV2Front = 65535;':''}
        sPBV2Back = f[3];
    }
    if (f[4] != 255 && sPBV2Front != f[4])
    {
        const struct PBV2Asset *a = &sPBV2Assets[f[4]];
        DmaCopy16(3, a->tiles, (void *)BG_CHAR_ADDR(1), a->bytes);
        DmaCopy16(3, a->map1, (void *)BG_SCREEN_ADDR(24), BG_SCREEN_SIZE);
        LoadPalette(a->pal, BG_PLTT_ID(1), PLTT_SIZE_4BPP);
        sPBV2Front = f[4];
    }
    LoadPalette(&f[9], BG_PLTT_ID(15) + 1, sizeof(u16));
    LoadPalette(&f[10], BG_PLTT_ID(0), sizeof(u16));
    ResetOamRange(0, 128);
    if (f[1])
        CpuCopy16(sPBV2Objects[f[0]], gMain.oamBuffer, f[1] * 8);
    SetGpuReg(REG_OFFSET_BG0CNT, BGCNT_PRIORITY(0) | BGCNT_CHARBASE(1) | BGCNT_SCREENBASE(24) | BGCNT_16COLOR | BGCNT_TXT512x512);
    SetGpuReg(REG_OFFSET_BG1CNT, BGCNT_PRIORITY(2) | BGCNT_CHARBASE(0) | BGCNT_SCREENBASE(28) | ${wide?'((f[11] & 4) ? BGCNT_256COLOR : BGCNT_16COLOR)':'BGCNT_16COLOR'} | ((f[11] & 2) ? BGCNT_TXT256x256 : BGCNT_TXT512x512));
    SetGpuReg(REG_OFFSET_BG0HOFS, f[7]); SetGpuReg(REG_OFFSET_BG0VOFS, f[8]);
    SetGpuReg(REG_OFFSET_BG1HOFS, f[5]); SetGpuReg(REG_OFFSET_BG1VOFS, f[6]);
    SetGpuReg(REG_OFFSET_DISPCNT, DISPCNT_MODE_0 | DISPCNT_BG2_ON | DISPCNT_OBJ_ON | DISPCNT_OBJ_1D_MAP
        | ((f[11] & 1) ? DISPCNT_WIN0_ON : 0)
        | (f[3] != 255 ? DISPCNT_BG1_ON : 0)
        | (f[4] != 255 ? DISPCNT_BG0_ON : 0));
    sPBV2Displayed = sPBV2Frame;
}
static void PBV2VBlank(void)
{
    if (sPBV2Displayed != sPBV2Frame)
        PBV2Draw();
    LoadOam();
    TransferPlttBuffer();
}
${p.handoffVBlank?'extern void PBPrepareNativeTitleHandoff(void);\n':''}static void PBV2End(void)
{${cue?'\n    if (sPBV2CueStarted) StopCryAndClearCrySongs();':''}${musicCue?'\n    if (sPBV2MusicStarted'+(titleCue?' && !sPBV2TitleStarted':'')+') m4aSongNumStop(MUS_HG_INTRO, FALSE);':''}${voiceCue?'\n    PBV2VoiceStop();':''}${logoCue?'\n    if (sPBV2LogoStarted) m4aSongNumStop(MUS_RG_GAME_FREAK, FALSE);':''}
    SetVBlankCallback(NULL);
    SetHBlankCallback(NULL);${p.handoffVBlank?`
    if (sPBV2Frame >= ARRAY_COUNT(sPBV2Frames) && sPBV2Displayed == ARRAY_COUNT(sPBV2Frames) - 1)
    {
        PBPrepareNativeTitleHandoff();
        return;
    }`:''}
    SetGpuReg(REG_OFFSET_DISPCNT, DISPCNT_FORCED_BLANK);
    SetMainCallback2(CB2_InitTitleScreen);
}
static void PBV2Main(void)
{
    if (JOY_NEW(A_BUTTON | START_BUTTON | SELECT_BUTTON))
    {
        PBV2End();
        return;
    }
    ${logoCue?`if (!sPBV2LogoStarted && sPBV2Displayed == ${logoCue.frame})
    {
        sPBV2LogoStarted = TRUE;
        m4aSongNumStart(MUS_RG_GAME_FREAK, FALSE);
    }
    `:''}${musicCue?`if (!sPBV2MusicStarted && sPBV2Displayed == ${musicCue.frame})
    {
        sPBV2MusicStarted = TRUE;${logoCue?'\n        if (sPBV2LogoStarted) m4aSongNumStop(MUS_RG_GAME_FREAK, FALSE);':''}
        m4aSongNumStart(MUS_HG_INTRO, FALSE);
    }
    `:''}${titleCue?`if (!sPBV2TitleStarted && sPBV2Displayed >= ${titleCue.frame} && !(gMPlayInfo_BGM.status & MUSICPLAYER_STATUS_TRACK)${voiceCue&&voiceCue.frame<titleCue.frame?' && !sPBV2VoicePlayer':''})
    {
        sPBV2TitleStarted = TRUE;
        m4aSongNumStart(MUS_HG_TITLE, FALSE);
    }
    `:''}${voiceCue?`if (!sPBV2VoiceStarted && sPBV2Displayed == ${voiceCue.frame} ${voiceCue.frame<titleCue.frame?' && !(gMPlayInfo_BGM.status & MUSICPLAYER_STATUS_TRACK)':' && sPBV2TitleStarted'})
    {
        sPBV2VoiceStarted = TRUE;
        PBV2VoiceStart();
    }
    if (sPBV2VoicePlayer)
    {
        sPBV2VoiceTicks++;
        if (IsPokemonCryPlaying(sPBV2VoicePlayer))
            sPBV2VoiceSeen = TRUE;
        else if (sPBV2VoiceSeen || sPBV2VoiceTicks >= 8)
            PBV2VoiceStop();
        if (sPBV2VoiceTicks >= 180)
            PBV2VoiceStop();
    }
    `:''}${cue?`if (!sPBV2CuePlayed && sPBV2Displayed == ${cue.frame})
    {
        sPBV2CuePlayed = TRUE;
        if (IsSpeciesEnabled(${cue.species}) && GetCryIdBySpecies(${cue.species}) != CRY_NONE)
        {
            PlayCry_NormalNoDucking(${cue.species}, 0, CRY_VOLUME, CRY_PRIORITY_NORMAL);
            sPBV2CueStarted = TRUE;
        }
    }
    `:''}sPBV2Phase += 20 * 280896;
    if (sPBV2Phase >= 16777216)
    {
        sPBV2Phase -= 16777216;
        if (++sPBV2Frame >= ARRAY_COUNT(sPBV2Frames))
        {
            PBV2End();
            return;
        }
    }
}
static void PBInitNativeIntroV2(void)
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
    SetGpuReg(REG_OFFSET_BG0HOFS, 0); SetGpuReg(REG_OFFSET_BG0VOFS, 0);
    SetGpuReg(REG_OFFSET_BG1HOFS, 0); SetGpuReg(REG_OFFSET_BG1VOFS, 0);
    SetGpuReg(REG_OFFSET_BG2HOFS, 0); SetGpuReg(REG_OFFSET_BG2VOFS, 0);
    SetGpuReg(REG_OFFSET_BG2CNT, BGCNT_PRIORITY(3) | BGCNT_CHARBASE(2) | BGCNT_SCREENBASE(23) | BGCNT_16COLOR | BGCNT_TXT256x256);
    SetGpuReg(REG_OFFSET_WIN0H, WIN_RANGE(0, 240));
    SetGpuReg(REG_OFFSET_WIN0V, WIN_RANGE(32, 128));
    SetGpuReg(REG_OFFSET_WININ, WININ_WIN0_BG0 | WININ_WIN0_BG1 | WININ_WIN0_BG2 | WININ_WIN0_OBJ);
    SetGpuReg(REG_OFFSET_WINOUT, 0);
    DmaFill16(3, 0, (void *)VRAM, VRAM_SIZE);
    DmaFill16(3, 0, (void *)PLTT, PLTT_SIZE);
    // Blank neighbouring screen blocks clip placed 512x512 BGs without wrapping
    // into the visible screen. Repeated 256-wide BGs deliberately wrap.
    DmaFill16(3, 0x1111, (void *)BG_CHAR_ADDR(2), 32);
    DmaFill16(3, 0xF000, (void *)BG_SCREEN_ADDR(23), BG_SCREEN_SIZE);
    gMain.oamLoadDisabled = FALSE;
    sPBV2Frame = 0; sPBV2Phase = 0; sPBV2Displayed = 65535;
    sPBV2Plan = 65535; sPBV2Back = 65535; sPBV2Front = 65535;${cue?'\n    sPBV2CuePlayed = FALSE; sPBV2CueStarted = FALSE;':''}${musicCue?'\n    sPBV2MusicStarted = FALSE;':''}${logoCue?'\n    sPBV2LogoStarted = FALSE;':''}${titleCue?'\n    sPBV2TitleStarted = FALSE;':''}${voiceCue?'\n    sPBV2VoiceStarted = FALSE; sPBV2VoiceSeen = FALSE; sPBV2VoiceTicks = 0; sPBV2VoicePlayer = NULL;':''}
    PBV2Draw();
    LoadOam();
    TransferPlttBuffer();
    SetVBlankCallback(PBV2VBlank);
    EnableInterrupts(INTR_FLAG_VBLANK);
    SetMainCallback2(PBV2Main);
}
`+END;
}
export function applyNativeIntro(original,files,engine,settings){
 if(settings.nativeIntro===undefined)return files;
 if(settings.nativeIntro.version===1)return legacyApply(original,files,engine,settings);
 validateNativeIntro(settings);
 validateNativeIntroCue(original,files,engine,settings);
 const prior=profile(original,engine),current=profile(files,engine);
 if(!prior||!current||prior.code!==current.code||original.get(PATH).length!==files.get(PATH).length||!original.get(PATH).every((v,i)=>files.get(PATH)[i]===v))throw Error('Native storyboard requires reviewed Heart & Soul source without concurrent intro edits.');
 let code=prior.code;
 if(settings.nativeIntro.musicCue){if(code.split(MUSIC_BOOT_ON).length!==2)throw Error('Reviewed native opening music boot hook changed.');code=code.replace(MUSIC_BOOT_ON,MUSIC_BOOT_OFF);}
 let effective=settings.nativeIntro;
 const title=settings.nativeTitle??inspectNativeTitle(files,engine)?.titlePack;
 if(title?.seamless&&(settings.nativeTitle||title.handoffVBlank)){
  reviewNativeTitleHandoff(effective,title);effective={...effective,handoffVBlank:true};
 }
 const out=new Map(files);out.set(PATH,sourceBytes(code.replace(ANCHOR,block(effective)+ANCHOR+ENTRY)));return out;
}

export function validateNativeIntroCue(original,files,engine,settings){
 if(settings.nativeIntro?.voiceCue){reviewBadgeVoice(original,engine);reviewBadgeVoice(files,engine);}
 const cue=settings.nativeIntro?.cue;if(!cue)return;
 const a=reviewNativeCryCue(original,engine,cue.species),b=reviewNativeCryCue(files,engine,cue.species);
 if(a.row.cry!==b.row.cry||a.row.path!==b.row.path)throw Error('Selected intro cry slot has changed.');
}

function reviewBadgeVoice(files,engine){
 if(engine!=='pokeemerald')throw Error('Badge voice requires reviewed native Heart & Soul source.');
 const m=sourceText(files.get('src/m4a.c')||new Uint8Array()).replaceAll('\r\n','\n');
 const pins={SetPokemonCryVolume:0x1609e0f9,SetPokemonCryPanpot:0x8a97c3e3,SetPokemonCryPitch:0x567523c3,SetPokemonCryLength:0x2bcc459e,SetPokemonCryProgress:0x9ead122c,SetPokemonCryRelease:0xfa5546b6,SetPokemonCryChorus:0x871330f1,SetPokemonCryPriority:0xf41df2ee,SetPokemonCryTone:0x58b82845,IsPokemonCryPlaying:0x952045f9,m4aMPlayStop:0x12151e8d,m4aMPlayVolumeControl:0xe5a17c68};
 for(const [name,hash] of Object.entries(pins)){
  const rows=[...m.matchAll(new RegExp('^[^\\n]+\\b'+name+'\\([^\\n]*\\)\\n\\{[\\s\\S]*?^\\}','gm'))];
  if(rows.length!==1||crc32(sourceBytes(rows[0][0]))!==hash)throw Error('Badge voice requires reviewed native cry playback and temporary music controls.');
 }
}
// The cue controls only the reviewed H&S native slots, never the global GBS flag.
// A user must bind an imported song to the existing source slot first.
export function validateNativeIntroMusic(files,engine,s){
 const introHandoff=files.has(PATH)&&sourceText(files.get(PATH)).includes('extern void PBPrepareNativeTitleHandoff(void);');
 const titleHandoff=files.has('src/title_screen.c')&&sourceText(files.get('src/title_screen.c')).includes('/* POKEBACON_TITLE_VBLANK_HANDOFF */');
 if(introHandoff||titleHandoff){
  const intro=inspectNativeIntro(files,engine)?.introPack,title=inspectNativeTitle(files,engine)?.titlePack;
  if(!intro?.handoffVBlank||!title?.handoffVBlank)throw Error('Seamless VBlank handoff requires both matching opening and title source packs.');
  reviewNativeTitleHandoff(intro,title);
 }

 if(!s.nativeIntro?.musicCue&&!s.nativeIntro?.logoCue&&!s.nativeTitle?.musicPCM&&!s.nativeIntro?.titleCue&&!s.nativeTitle?.carryTitleMusic)return;
 if(s.nativeIntro?.titleCue&&!s.nativeTitle?.carryTitleMusic&&!inspectNativeTitle(files,engine)?.titleCarryMusic)throw Error('Title descent music requires a compatible title graphics pack that carries the song into the title screen.');
 if(engine!=='pokeemerald'||!files.has('include/constants/songs.h')||crc32(sourceBytes(sourceText(files.get('include/constants/songs.h')).replaceAll('\r\n','\n')))!==0x4ba9a444)throw Error('Opening/title PCM cue requires the reviewed H&S song constants.');
 const m=sourceText(files.get('src/m4a.c')||new Uint8Array()).replaceAll('\r\n','\n');
 for(const [name,hash] of Object.entries({GetSong:0x7bb8c3fb,m4aSongNumStart:0x28f578d7,m4aSongNumStop:0x1f3ef954,...(s.nativeIntro?.titleCue||s.nativeTitle?.carryTitleMusic?{m4aSongNumStartOrChange:0x690df45f}:{})})){
  const rows=[...m.matchAll(new RegExp('^[^\\n]+\\b'+name+'\\([^\\n]*\\)\\n\\{[\\s\\S]*?^\\}','gm'))];
  if(rows.length!==1||crc32(sourceBytes(rows[0][0]))!==hash)throw Error('Opening/title PCM cue requires reviewed native song playback.');
 }
 const slots=sourceSongSlots(files,engine),dir=sourceMusicOutputDirectory(files,engine);
 for(const [enabled,line,name] of [[s.nativeIntro?.logoCue,541,'logo'],[s.nativeIntro?.musicCue,569,'opening'],[s.nativeTitle?.musicPCM||s.nativeIntro?.titleCue||s.nativeTitle?.carryTitleMusic,570,'title']]){
  if(!enabled)continue;const row=slots.find(r=>r.id==='sound/song_table.inc:'+line);
  if(!row||!/^mus_studio_\d+$/.test(row.symbol)||!files.has(dir+row.symbol+'.s'))throw Error('Bind an imported native song to the reviewed H&S '+name+' slot before exporting the PCM cue.');
 }
}
