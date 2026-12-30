// Reviewed H&S RTC berry maturity controls. No changes to save records/timers.
import {sourceText, sourceBytes} from './source-archive.js';
import {crc32} from './zip.js';
const PATH='src/berry.c', PREFIX=PATH+'::POKEBACON_BERRY_MATURITY_', MAX=4095;
const HEADER='static u16 GetStageDurationByBerryType(u8 berry)';
const STOCK=HEADER+'\n{\n#if IS_HNS\n    if (berry == ITEM_TO_BERRY(ITEM_LUM_BERRY) || berry == ITEM_TO_BERRY(ITEM_SITRUS_BERRY))\n        return 12 * 2;\n    return 3 * 2;\n#else\n    return GetBerryInfo(berry)->growthDuration * 60 / (OW_BERRY_SIX_STAGES ? 6 : 4);\n#endif\n}';
const NAMES='CHERI CHESTO PECHA RAWST ASPEAR LEPPA ORAN PERSIM LUM SITRUS FIGY WIKI MAGO AGUAV IAPAPA RAZZ BLUK NANAB WEPEAR PINAP POMEG KELPSY QUALOT HONDEW GREPA TAMATO CORNN MAGOST RABUTA NOMEL SPELON PAMTRE WATMEL DURIN BELUE CHILAN OCCA PASSHO WACAN RINDO YACHE CHOPLE KEBIA SHUCA COBA PAYAPA TANGA CHARTI KASIB HABAN COLBUR BABIRI ROSELI LIECHI GANLON SALAC PETAYA APICOT LANSAT STARF ENIGMA MICLE CUSTAP JABOCA ROWAP KEE MARANGA'.split(' ');
const MARK='    // PokeBacon berry maturity v1: ';
const valid=v=>Number.isInteger(v)&&v>=0&&v<=MAX;
function fn(src,header){
 const anchor=header+'\n{',start=src.indexOf(anchor);if(start<0||src.indexOf(anchor,start+1)>=0)return null;
 let depth=0;for(let i=start+header.length+1;i<src.length;i++){if(src[i]==='{')depth++;if(src[i]==='}'&&!--depth)return {start,end:i+1,body:src.slice(start,i+1)};}return null;
}
function fingerprint(src,header,ids){const a=fn(src,header);return !!a&&ids.includes(crc32(sourceBytes(a.body)));}
export function renderBerryMaturity(values,names=NAMES){
 const active=['ALL',...names].filter(n=>values[n]!==undefined&&values[n]!==0);
 if(Object.keys(values).some(n=>!['ALL',...names].includes(n)||!valid(values[n])))throw Error('Invalid berry maturity setting.');
 if(!active.length)return STOCK;
 const payload=active.map(n=>n+'='+values[n]).join(',');
 let branch=MARK+payload+'\n';
 const overrides=active.filter(n=>n!=='ALL');
 if(overrides.length){
  branch+='    switch (berry)\n    {\n'+overrides.map(n=>'    case ITEM_TO_BERRY(ITEM_'+n+'_BERRY): return '+values[n]+';\n').join('')+'    }\n';
 }
 branch+=values.ALL?'    return '+values.ALL+';\n':STOCK.slice(STOCK.indexOf('#if IS_HNS\n')+11,STOCK.indexOf('#else'));
 return STOCK.slice(0,STOCK.indexOf('#if IS_HNS\n')+11)+branch+STOCK.slice(STOCK.indexOf('#else'));
}
function reviewed(files,engine){
 if(engine!=='pokeemerald')return null;
 const read=p=>files.has(p)?sourceText(files.get(p)).replace(/\r\n/g,'\n'):'';
 const src=read(PATH),mk=read('Makefile'),globals=read('include/constants/global.h'),berry=read('include/global.berry.h'),items=read('include/constants/items.h');
 if(!/^\s*GAME_VERSION\s*:=\s*POKEMON_HNS\s*$/m.test(mk)||!/#elif defined\(POKEMON_HNS\)\n\s*#define GAME_VERSION \(VERSION_EMERALD\)\n\s*#define IS_FRLG 0\n\s*#define IS_HNS 1/.test(globals)||!/u16 minutesUntilNextStage:14;/.test(berry))return null;
 if(!fingerprint(src,'bool32 BerryTreeGrow(struct BerryTree *tree)',[0x120822c2])||!fingerprint(src,'void BerryTreeTimeUpdate(s32 minutes)',[0xdf13b774,0x9f18e087])||!fingerprint(src,'void PlantBerryTree(u8 id, u8 berry, u8 stage, bool8 allowGrowth)',[0x89528cc0]))return null;
 const names=NAMES.filter(n=>new RegExp('^\\s*ITEM_'+n+'_BERRY\\s*=','m').test(items)&&src.includes('[ITEM_'+n+'_BERRY - FIRST_BERRY_INDEX]'));
 if(!names.includes('LUM')||!names.includes('SITRUS'))return null;
 const a=fn(src,HEADER);if(!a)return null;let values={};
 if(a.body!==STOCK){
  const line=a.body.split('\n').find(s=>s.startsWith(MARK));if(!line)return null;
  for(const seg of line.slice(MARK.length).split(',')){const m=seg.match(/^([A-Z]+)=([1-9][0-9]{0,3})$/);if(!m||Object.hasOwn(values,m[1])||!['ALL',...names].includes(m[1])||!valid(Number(m[2])))return null;values[m[1]]=Number(m[2]);}
  if(renderBerryMaturity(values,names)!==a.body)return null;
 }
 return {src,...a,values,names,crlf:sourceText(files.get(PATH)).includes('\r\n')};
}
export const isSourceBerryGrowthOption=id=>typeof id==='string'&&id.startsWith(PREFIX);
export function sourceBerryGrowthOptions(files,engine){
 const a=reviewed(files,engine);if(!a)return [];
 return ['ALL',...a.names].map(n=>({id:PREFIX+n,path:PATH,name:'POKEBACON_BERRY_MATURITY_'+n,category:'Berry growth · Heart & Soul',type:'number',min:0,max:MAX,value:a.values[n]||0,locked:false,label:n==='ALL'?'All berries: minutes until ripe':n[0]+n.slice(1).toLowerCase()+' Berry: minutes until ripe',description:n==='ALL'?'0 keeps native maturity (6 minutes, Lum and Sitrus 24 minutes). Applies to newly planted trees; individual berry overrides take precedence. Native ripe berries remain until picked; only time to maturity changes.':'0 inherits global or original maturity ('+(['LUM','SITRUS'].includes(n)?24:6)+' minutes). Existing saved countdowns are preserved; next native cycle uses the revised duration.'}));
}
export function applySourceBerryGrowthOptions(files,engine,changes){
 const ids=Object.keys(changes).filter(isSourceBerryGrowthOption);if(!ids.length)return files;
 const a=reviewed(files,engine);if(!a)throw Error('This source berry-growth runtime is not reviewed.');
 const values={...a.values};
 for(const id of ids){const n=id.slice(PREFIX.length);if(!['ALL',...a.names].includes(n)||!valid(changes[id]))throw Error('Invalid berry maturity setting.');values[n]=changes[id];}
 const body=renderBerryMaturity(values,a.names),out=new Map(files);
 const next=a.src.slice(0,a.start)+body+a.src.slice(a.end);
 out.set(PATH,sourceBytes(a.crlf?next.replace(/\n/g,'\r\n'):next));
 return out;
}
