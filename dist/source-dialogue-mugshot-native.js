// Isolated native source-adapter candidate; not released.
// Exact reviewed H&S source only; native gameplay proof still required.
import {sha256Small} from './sha256.js';
import {inspectSourceDialogue} from './source-map-dialogue.js';
import {validateMugshot} from './dialogue-mugshot.js';
import {spriteViewPalette} from './sprite-workbench.js';
import {applyAuthoredDialogueNpcs} from './source-authored-dialogue-npc.js';
const PINS=Object.freeze({
 'Makefile':'e762a33755a87d4542cf3195b020c833b85b5e64b0307944e1fe5fd0ba4619fb',
 'src/sprite.c':'94946ba00ac7678dd90b8659b14196f40bd16acb67380e7e1e5bb1e8569a019b',
 'src/script.c':'9264827746eecc8f3b9029274da022e988a28ff3102f77544395459b447f1490',
 'src/scrcmd.c':'283ba553cf7d641582f581930042b00c0aa264a077bc40726513f9e887c2d288',
 'src/field_message_box.c':'3ae5db1d38e973b34b388d33827e2cd4f84a4786d86860fb41ead75c647a2c92',
 'include/sprite.h':'94ea63f2dd142c66f7e53de13c1cbe9dbb8486cdbd60833e2e4e80d55333efb4',
 'include/script.h':'6cc0562b197bc07cb37444506faf3a4ee69ff07b42d2ee393cd1677da84f8b3a',
 'asm/macros/event.inc':'7332b40b15349f9afa7a37eebb0e472d431ff8029f3f0070a175692c1371bebc',
 'data/specials.inc':'13a5d069262c43e4b3f20cbdee7019aa000cf8c7e26dcd79a84008e741ffcee5',
 'data/scripts/std_msgbox.inc':'3fc9af3214b87d910c3536543a159761f7efdba35c3f6b7220984226e6c0b92f',
});
export const NATIVE_MUGSHOT_REVIEW_PATHS=Object.keys(PINS);
const SITES=new Set(['data/pikayellow/maps/PalletTown_Frlg/scripts.inc::PalletTown_Text_StudioStandBack','data/pikayellow/maps/PalletTown_ProfessorOaksLab_Frlg/scripts.inc::PalletTown_ProfessorOaksLab_Text_StudioYellow_arrival']);
const C='src/studio_dialogue_mugshot.c',dec=new TextDecoder(),enc=new TextEncoder(),text=(f,p)=>dec.decode(f.get(p)||new Uint8Array());
function exact(s,a,b){if(s.split(a).length!==2)throw Error('Reviewed source hook differs');return s.replace(a,b);}
export function nativeMugshotCapability(files,engine){
 try{return engine==='pokeemerald'&&!files.has(C)&&Object.entries(PINS).every(([path,hash])=>files.has(path)&&sha256Small(files.get(path))===hash)&&inspectSourceDialogue(files,engine).length>0;}catch{return false;}
}
export function mugshot4bpp(frame){
 if(!Array.isArray(frame)||frame.length!==4096||frame.some(n=>!Number.isInteger(n)||n<0||n>15))throw Error('Expected a 64×64 indexed portrait.');
 const output=new Uint8Array(2048);let k=0;
 for(let ty=0;ty<8;ty++)for(let tx=0;tx<8;tx++)for(let y=0;y<8;y++)for(let x=0;x<8;x+=2){const i=(ty*8+y)*64+tx*8+x;output[k++]=frame[i]|frame[i+1]<<4;}
 return output;
}
const palette555=p=>p.map((hex,i)=>{
 if(!/^#[0-9a-f]{6}$/i.test(hex))throw Error('Invalid mugshot palette.');
 const r=Math.round(parseInt(hex.slice(1,3),16)*31/255),g=Math.round(parseInt(hex.slice(3,5),16)*31/255),b=Math.round(parseInt(hex.slice(5,7),16)*31/255);
 return i===0?0:r|g<<5|b<<10;
});
const array=(type,name,length,values)=>'static const '+type+' '+name+'['+length+'] __attribute__((aligned(4))) = {\n'+Array.from({length:Math.ceil(values.length/32)},(_,i)=>'    '+Array.from(values.slice(i*32,i*32+32)).join(', ')+',').join('\n')+'\n};\n';
function generateC(rows){
 const head='/* Generated test candidate: explicit runtime proof required before integration. */\n#include "global.h"\n#include "sprite.h"\n#include "script.h"\n';
 let code=head+rows.map((r,i)=>array('u8','sPBMugshotTiles'+i,2048,r.tiles)+array('u16','sPBMugshotPalette'+i,16,r.palette)).join('\n');
 code+=String.raw`
#define PB_MUGSHOT_TAG 0x7D00
static EWRAM_DATA u8 sPBMugshotSpriteId = 0;
static EWRAM_DATA bool8 sPBMugshotActive = FALSE;
void PBHideDialogueMugshot(void);
static void MugshotCallback(struct Sprite *sprite){(void)sprite;if(!ScriptContext_IsEnabled())PBHideDialogueMugshot();}
static const struct OamData sOam={.shape=ST_OAM_SQUARE,.size=3,.priority=0};
static const struct SpriteTemplate sTemplate={.tileTag=PB_MUGSHOT_TAG,.paletteTag=PB_MUGSHOT_TAG,.oam=&sOam,.anims=gDummySpriteAnimTable,.images=NULL,.affineAnims=gDummySpriteAffineAnimTable,.callback=MugshotCallback};
void PBHideDialogueMugshot(void)
{
 if(sPBMugshotActive && sPBMugshotSpriteId<MAX_SPRITES && gSprites[sPBMugshotSpriteId].inUse && gSprites[sPBMugshotSpriteId].callback==MugshotCallback)
 {
  bool8 tiles=GetSpriteTileStartByTag(PB_MUGSHOT_TAG)==gSprites[sPBMugshotSpriteId].sheetTileStart;
  bool8 palette=IndexOfSpritePaletteTag(PB_MUGSHOT_TAG)==gSprites[sPBMugshotSpriteId].oam.paletteNum;
  DestroySprite(&gSprites[sPBMugshotSpriteId]);
  if(tiles)FreeSpriteTilesByTag(PB_MUGSHOT_TAG);
  if(palette)FreeSpritePaletteByTag(PB_MUGSHOT_TAG);
 }
 sPBMugshotActive=FALSE;
}
static void Show(const u8 *tiles,const u16 *palette,bool8 right)
{
 const struct SpriteSheet sheet={.data=tiles,.size=2048,.tag=PB_MUGSHOT_TAG};
 const struct SpritePalette pal={.data=palette,.tag=PB_MUGSHOT_TAG};
 PBHideDialogueMugshot();
 if(GetSpriteTileStartByTag(PB_MUGSHOT_TAG)!=TAG_NONE||IndexOfSpritePaletteTag(PB_MUGSHOT_TAG)!=0xFF)return;
 if(LoadSpriteSheet(&sheet)==TAG_NONE)return;
 if(LoadSpritePalette(&pal)==0xFF){FreeSpriteTilesByTag(PB_MUGSHOT_TAG);return;}
 sPBMugshotSpriteId=CreateSprite(&sTemplate,right?200:40,72,0);
 if(sPBMugshotSpriteId>=MAX_SPRITES){FreeSpriteTilesByTag(PB_MUGSHOT_TAG);FreeSpritePaletteByTag(PB_MUGSHOT_TAG);return;}
 sPBMugshotActive=TRUE;
 gSprites[sPBMugshotSpriteId].coordOffsetEnabled=FALSE;
}
`;
 return code+rows.map((r,i)=>'void PBShowDialogueMugshot'+i+'(void){Show(sPBMugshotTiles'+i+',sPBMugshotPalette'+i+','+(r.side==='right'?'TRUE':'FALSE')+');}\n').join('');
}
export function prepareNativeMugshotCandidate(original,engine,project,bindings,files=original,authored=[]){
 if(!Array.isArray(bindings)||(!bindings.length&&!authored.length)||bindings.length>12)throw Error('Choose 1–12 reviewed direct dialogue call sites.');
 if(!nativeMugshotCapability(original,engine)||!nativeMugshotCapability(files,engine))throw Error('This exact attachment has no reviewed candidate native mugshot source path.');
 const profiles=inspectSourceDialogue(files,engine),out=new Map(files),rows=[],ids=new Set();
 const appendArt=(value,path,label)=>{
  if(rows.length>=12)throw Error('Use at most 12 native mugshot dialogue actions per source export.');
  const g=validateMugshot(project,value),i=rows.length;
  rows.push({path,label,tiles:mugshot4bpp(g.views.mugshot.frames[value.frame]),palette:palette555(spriteViewPalette(g,'mugshot')),side:value.side});
  return i;
 };
 for(const b of bindings){
  if(!b||Object.keys(b).some(k=>!['path','label','groupId','frame','side'].includes(k)))throw Error('Invalid source mugshot binding.');
  const profile=profiles.find(p=>p.path===b.path),row=profile?.rows.find(r=>r.label===b.label),key=b.path+'::'+b.label;
  if(!row||!SITES.has(key)||ids.has(key))throw Error('Choose a unique exact reviewed dialogue label.');ids.add(key);
  
  const script=text(out,b.path),match=[...script.matchAll(new RegExp('^([\\t ]*)msgbox[\\t ]+'+b.label+'(?:[\\t ]*,[\\t ]*MSGBOX_DEFAULT)?[\\t ]*(?:@[^\\r\\n]*)?$', 'gm'))];
  if(match.length!==1)throw Error('Only one reviewed direct default message call is supported; no choices or conditional messages.');
  const m=match[0],i=appendArt({groupId:b.groupId,frame:b.frame,side:b.side},b.path,b.label),ind=m[1],wrap=ind+'special PBShowDialogueMugshot'+i+'\n'+m[0]+'\n'+ind+'special PBHideDialogueMugshot';
  out.set(b.path,enc.encode(script.slice(0,m.index)+wrap+script.slice(m.index+m[0].length)));
 }
 for(const b of authored)if(!profiles.some(p=>p.path==='data/pikayellow/maps/'+b.map+'/scripts.inc'))throw Error('The selected native map script is not an exact reviewed source profile.');
 applyAuthoredDialogueNpcs(out,original,engine,project,authored,appendArt);
 const specials=text(files,'data/specials.inc');
 out.set('data/specials.inc',enc.encode(specials+(specials.endsWith('\n')?'':'\n')+rows.map((r,i)=>'\tdef_special PBShowDialogueMugshot'+i+'\n').join('')+'\tdef_special PBHideDialogueMugshot\n'));
 out.set(C,enc.encode(generateC(rows)));
 for(const [p,anchors] of [['src/script.c',['void ScriptContext_Init(void)\n{','void ScriptContext_SetupScript(const u8 *ptr)\n{']],['src/field_message_box.c',['void HideFieldMessageBox(void)\n{','void StopFieldMessage(void)\n{']]]){
  let s=exact(text(files,p),'#include "global.h"','#include "global.h"\nextern void PBHideDialogueMugshot(void);');
  for(const anchor of anchors)s=exact(s,anchor,anchor+'\n    PBHideDialogueMugshot();');
  out.set(p,enc.encode(s));
 }
 return{files:out,report:{profile:'exact-reviewed-HS-PikaYellow-source',runtime:'reviewed direct dialogue and explicitly generated repeatable NPC talk scripts only',bindings:rows.map(({path,label,side})=>({path,label,side})),changes:[...out.keys()].filter(p=>out.get(p)!==files.get(p))}};
}

export function validateNativeMugshotBindings(s){
 const rows=s.sourceNativeMugshots;if(rows===undefined)return;
 if(!Array.isArray(rows)||rows.length<1||rows.length>12)throw Error('Choose 1–12 reviewed visual dialogue mugshots.');
 const keys=new Set();for(const b of rows){
  if(!b||Object.keys(b).length!==5||Object.keys(b).some(k=>!['path','label','groupId','frame','side'].includes(k))||typeof b.path!=='string'||!/^data\/pikayellow\/maps\/[A-Za-z0-9_]+\/scripts\.inc$/.test(b.path)||typeof b.label!=='string'||!/^[A-Za-z0-9_]{1,140}$/.test(b.label)||typeof b.groupId!=='string'||b.groupId.length>140||!Number.isInteger(b.frame)||b.frame<0||b.frame>4||!['left','right'].includes(b.side))throw Error('Invalid native dialogue mugshot binding.');
  const key=b.path+'::'+b.label;if(!SITES.has(key))throw Error('This source dialogue call has no reviewed native mugshot adapter.');if(keys.has(key))throw Error('Duplicate native dialogue mugshot binding.');keys.add(key);
 }
}
export function isNativeMugshotSite(files,engine,path,label){
 if(!SITES.has(path+'::'+label)||!nativeMugshotCapability(files,engine)||!inspectSourceDialogue(files,engine).find(p=>p.path===path)?.rows.some(r=>r.label===label))return false;
 return [...text(files,path).matchAll(new RegExp('^([\\t ]*)msgbox[\\t ]+'+label+'(?:[\\t ]*,[\\t ]*MSGBOX_DEFAULT)?[\\t ]*(?:@[^\\r\\n]*)?$', 'gm'))].length===1;
}
