const enc=new TextEncoder(), dec=new TextDecoder();
const scriptPath=/^data\/(?:(?:pikayellow\/)?maps\/[\w]+\/scripts|scripts\/[\w/-]+)\.inc$/;
const dynamicPath='src/shop.c';
const dynamicLabel=/^sShopInventory_(?:ZeroBadges|OneBadge|TwoBadges|ThreeBadges|FourBadges|FiveBadges|SixBadges|SevenBadges|EightBadges)(?:_PC)?$/;
const dynamicArg=/^(?:0|0x0+)$/;
const symbol=/^[A-Za-z_]\w*$/, item=/^ITEM_[A-Z0-9_]+$/;
const fail=m=>{throw Error(m);}, same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const utf=(files,p)=>dec.decode(files.get(p)||new Uint8Array());
export function martItemName(id){return id.replace(/^ITEM_/,'').toLowerCase().replace(/_/g,' ').replace(/\b[a-z]/g,c=>c.toUpperCase()).replace(/\b(Tm|Hm)(?=\d)/g,m=>m.toUpperCase()).replace(/^Poke Ball$/,'Poké Ball');}
function nativeShopScripts(files){
 const root='data/event_scripts.s', main=utf(files,root);
 if(!main.includes('data/pikayellow/maps/'))return null;
 const makefile=utf(files,'Makefile');
 if(!files.has('include/constants/pikayellow_campaign.h')||!makefile.includes('BUILD_NAME := pikayellow'))return new Set();
 const result=new Set(),visited=new Set(),values={IS_PIKAYELLOW:true,PIKAYELLOW:true,IS_HNS:true,IS_FRLG:false};
 function condition(expr){
  expr=expr.trim();if(expr==='1')return true;if(expr==='0')return false;
  const m=expr.match(/^(!)?([A-Z0-9_]+)$/);
  return m&&Object.hasOwn(values,m[2])?(m[1]?!values[m[2]]:values[m[2]]):null;
 }
 function scan(path){
  if(visited.has(path)||!files.has(path))return;
  visited.add(path);if(scriptPath.test(path))result.add(path);
  const stack=[];let active=true;
  for(const l of utf(files,path).split(/\r?\n/)){
   const directive=l.trim().match(/^[.#]\s*(if|ifdef|ifndef|elseif|elif|else|endif)\b(?:\s+([^@]*?))?\s*$/);
   if(directive){
    const [,kind,expr='']=directive;
    if(kind==='endif'){if(stack.length)active=stack.pop().parent;}
    else if(kind==='else'||kind==='elseif'||kind==='elif'){
     const top=stack.at(-1);if(!top)continue;
     const value=kind==='else'?true:condition(expr);
     active=top.parent&&top.seen===false&&value===true;
     if(top.seen===false)top.seen=value;
    }else{
     const val=condition((kind==='ifndef'?'!':'')+expr);
     stack.push({parent:active,seen:val});active=active&&val===true;
    }
    continue;
   }
   const child=active&&l.match(/^\s*\.include\s+"(data\/[A-Za-z0-9_./-]+)"\s*$/);
   if(child&&!child[1].includes('..'))scan(child[1]);
  }
 }
 scan(root);return result;
}
export function inspectSourceMarts(files){
 const items=new Map(), existingOnly=new Set(), meta=new Map(), header=utf(files,'include/constants/items.h');
 for(const m of header.matchAll(/^\s*#define[ \t]+(ITEM_[A-Z0-9_]+)[ \t]+(0x[\da-fA-F]+|\d+)\b([^\r\n]*)/gm)){
  const n=Number(m[2]);if(n>0&&n<65535&&!/^ITEM_(?:COUNT|NONE|UNUSED|DUMMY|UNKNOWN|INVALID)(?:_|$)/.test(m[1])&&/^(?:\s*)(?:(?:\/\/|\/\*).*)?$/.test(m[3]))items.set(m[1],n);
 }
 const itemEnum=header.match(/\benum(?:\s+__attribute__\(\(packed\)\))?\s+Item\s*\{([\s\S]*?)^};/m)?.[1];
 for(const m of (itemEnum||'').matchAll(/^\s*(ITEM_[A-Z0-9_]+)(?:\s*=\s*(0x[\da-fA-F]+|\d+|ITEM_[A-Z0-9_]+|FIRST_[A-Z0-9_]+))?\s*,/gm)){
  if(!/^ITEM_(?:COUNT|NONE|UNUSED|DUMMY|UNKNOWN|INVALID|LIST_END|FIELD_ARROW)(?:_|$)/.test(m[1]))items.set(m[1],m[2]&&Number.isFinite(Number(m[2]))?Number(m[2]):null);
 }
 if(header.includes('R_ZIP(ENUM_TM,')&&header.includes('R_ZIP(ENUM_HM,')){
  const macro=utf(files,'include/constants/tms_hms.h');
  for(const type of ['TM','HM']){
   const lines=macro.split(/\r?\n/), variants=[];
   for(let i=0;i<lines.length;i++){
    if(!lines[i].startsWith('#define FOREACH_'+type+'(F)'))continue;
    let body=lines[i];
    while(lines[i].trimEnd().endsWith('\\')&&i+1<lines.length)body+=' '+lines[++i];
    variants.push(new Set([...body.matchAll(/\bF\(([A-Z0-9_]+)\)/g)].map(x=>x[1])));
   }
   for(const v of new Set(variants.flatMap(x=>[...x]))){
    const id='ITEM_'+type+'_'+v;items.set(id,null);
    if(!variants.every(x=>x.has(v)))existingOnly.add(id);
   }
  }
 }
 const graphics=utf(files,'src/data/graphics/items.h'), icons=new Map();
 for(const m of graphics.matchAll(/\b(gItemIcon_\w+)\[\]\s*=\s*INCBIN_U32\("([^"]+)"\)/g)){
  const p=m[2].replace(/\.4bpp(?:\.[\w]+)?$/,'.png');if(files.has(p))icons.set(m[1],p);
 }
 for(const m of utf(files,'src/data/items.h').matchAll(/\[(ITEM_[A-Z0-9_]+)\]\s*=\s*\{([\s\S]*?)[\r\n][ \t]*},/g)){
  if(!items.has(m[1]))continue;
  let name=m[2].match(/\.name\s*=\s*(?:ITEM_NAME|_)\("([^"\\]+)"\)/)?.[1];
  if(name&&name===name.toUpperCase()&&name!==martItemName(m[1]).toUpperCase())name=name.toLowerCase().replace(/\b[a-z]/g,c=>c.toUpperCase());
  else if(name===name?.toUpperCase())name=martItemName(m[1]);
  const icon=icons.get(m[2].match(/\.iconPic\s*=\s*(gItemIcon_\w+)/)?.[1]);
  meta.set(m[1],{name,icon});
 }
 if(!items.size)return {items,existingOnly,meta,shops:[],tables:new Map(),refs:new Map()};
 const shops=[],tables=new Map(),refs=new Map(),included=nativeShopScripts(files),roots=new Map(),actors=[];
 for(const [path,bytes] of files){
  if(!scriptPath.test(path)||(included&&!included.has(path)))continue;
  const src=dec.decode(bytes), map=path.match(/^data\/(?:pikayellow\/)?maps\/(\w+)\//)?.[1];
  let label='', offset=0, ordinal=0, active=null;
  const calls=[];
  if(map){
   try{for(const [i,o] of (JSON.parse(utf(files,'data/maps/'+map+'/map.json')).object_events||[]).entries())if(symbol.test(o.script||''))actors.push({map,script:o.script,number:i+1,x:o.x,y:o.y,graphics:o.graphics_id});}catch{}
  }
  for(const line of src.match(/[^\n]*\n|[^\n]+$/g)||[]){
   const s=line.replace(/(?:@|\/\/|;).*/,'').trim();
   const tag=s.match(/^([A-Za-z_]\w*)::?$/);
   if(tag){
    label=tag[1];ordinal=0;
    active={path,label,stock:[],begin:null,end:null,valid:false};if(!tables.has(label))tables.set(label,active);else tables.set(label,null);
    roots.set(label,new Set());
   }else if(active&&active.end===null&&s){
    const entry=s==='pokemartlistend'?['','ITEM_NONE']:s.match(/^\.2byte\s+(ITEM_[A-Z0-9_]+)$/);
    if(!entry)active=null;
    else if(entry[1]==='ITEM_NONE'){
     active.end=offset;active.valid=active.stock.length>0&&active.stock.every(id=>items.has(id));
    }else{active.begin??=offset;active.stock.push(entry[1]);}
   }
   const p=s.match(/^pokemart\s+([A-Za-z_]\w*|0[xX]0+|0)$/);
   if(p){
    const arg=p[1], token=offset+line.indexOf(arg,line.indexOf('pokemart')+8);
    const call={key:path+'#'+label+'#'+ordinal++,arg,path,label,map,token,actors:[]};
    if(symbol.test(arg)){if(!refs.has(arg))refs.set(arg,[]);refs.get(arg).push(call);}
    if(label)calls.push(call);
   }
   const goto=s.match(/^(?:goto|goto_if\w*|call|call_if\w*)\b[^\r\n]*?([A-Za-z_]\w*)$/);
   if(goto&&roots.has(label))roots.get(label).add(goto[1]);
   offset+=line.length;
  }
  shops.push(...calls);
 }
 const byLabel=new Map();
 for(const c of shops){if(!byLabel.has(c.label))byLabel.set(c.label,[]);byLabel.get(c.label).push(c);}
 for(const a of actors){
  const reached=new Set(),queue=[a.script];
  while(queue.length){const l=queue.pop();if(reached.has(l))continue;reached.add(l);
   for(const c of byLabel.get(l)||[])c.actors.push(a);
   queue.push(...(roots.get(l)||[]));
  }
 }
 const csrc=utf(files,dynamicPath);
 const nativeDynamic=/sMartInfo\.itemList\s*=\s*sShopInventories\[badgeCount\];/.test(csrc)&&/sMartInfo\.itemList\s*=\s*sShopInventories_PC\[badgeCount\];/.test(csrc)&&/if\s*\(items\s*==\s*NULL\)/.test(csrc);
 if(nativeDynamic&&included?.size!==0){
  const dynamicCalls=shops.filter(x=>dynamicArg.test(x.arg)), known=dynamicCalls.length;
  for(const m of csrc.matchAll(/^static const u16 (sShopInventory_\w+)\[\]\s*=\s*\{[^\S\n]*\n([\s\S]*?)^};/gm)){
   if(!dynamicLabel.test(m[1])||!new RegExp('^ +'+m[1]+',?$', 'm').test(csrc))continue;
   const lines=m[2].match(/[^\n]*\n|[^\n]+$/g)||[], stock=[], begin=m.index+m[0].indexOf(m[2]);let end=begin, terminal=false;
   for(const line of lines){
    const clean=line.replace(/\/\/.*$/,'').trim();
    if(/^ITEM_NONE,?$/.test(clean)){terminal=true;break;}
    const entry=clean.match(/^(ITEM_[A-Z0-9_]+),$/);
    if(clean&&!entry)break;
    if(entry)stock.push(entry[1]);
    end+=line.length;
   }
   if(!terminal||!stock.length||!stock.every(id=>items.has(id)))continue;
   const label=m[1];
   tables.set(label,{label,path:dynamicPath,stock,begin,end,valid:true,dynamic:true});
   shops.push({key:dynamicPath+'#'+label+'#0',arg:label,path:dynamicPath,label,map:'Shared Johto Mart stock',dynamicTier:true,actors:[],linked:known});
  }
  for(const c of dynamicCalls)if(tables.get('sShopInventory_ZeroBadges')?.valid)c.dynamicFixed=true;
 }
 for(const c of shops){
  const t=tables.get(c.dynamicFixed?'sShopInventory_ZeroBadges':c.arg);
  c.stock=t?.valid?t.stock:null;c.linked=c.linked||refs.get(c.arg)?.length||0;
  c.reason=c.stock?null:!symbol.test(c.arg)?'This clerk uses dynamic engine stock. This version only edits explicit script stock lists.':'The native stock table is missing, ambiguous or in an unsupported format.';
 }
 return {items,existingOnly,meta,shops:shops.sort((a,b)=>(a.map||a.path).localeCompare(b.map||b.path)),tables,refs};
}
export function validateSourceMartEdits(settings){
 const edits=settings.sourceMartEdits;if(edits===undefined)return;
 if(!Array.isArray(edits)||!edits.length||edits.length>128)fail('Invalid PokéMart edits.');
 const keys=new Set();
 for(const e of edits){
  const parts=typeof e?.key==='string'?e.key.split('#'):[];
  if(parts.length!==3||(!scriptPath.test(parts[0])&&!(parts[0]===dynamicPath&&dynamicLabel.test(parts[1])))||!symbol.test(parts[1])||!/^\d{1,5}$/.test(parts[2])||!(symbol.test(e.arg||'')||dynamicArg.test(e.arg||''))||!['isolated','shared'].includes(e.scope)||keys.has(e.key)||![e.before,e.after].every(a=>Array.isArray(a)&&a.length>0&&a.length<=50&&a.every(x=>typeof x==='string'&&item.test(x)&&x!=='ITEM_NONE')))fail('Invalid PokéMart stock edit.');
  keys.add(e.key);
 }
}
export function applySourceMartEdits(base,files,settings){
 validateSourceMartEdits(settings);
 if(!settings.sourceMartEdits)return files;
 const original=inspectSourceMarts(base), live=base===files?original:inspectSourceMarts(files);
 const result=new Map(files), changes=new Map(), occupied=new Set(live.tables.keys());
 const add=(p,start,end,patch)=>{if(!changes.has(p))changes.set(p,[]);changes.get(p).push({start,end,patch});};
 const idMap=new Map(live.shops.map(c=>[c.key,c])), priorMap=new Map(original.shops.map(c=>[c.key,c])), shared=new Set();
 const stockLines=(s,eol)=>s.map(id=>'\t.2byte '+id+eol).join('');
 for(const e of settings.sourceMartEdits){
  const b=priorMap.get(e.key),c=idMap.get(e.key),t=live.tables.get(c?.dynamicFixed?'sShopInventory_ZeroBadges':e.arg);
  if(!b||b.arg!==e.arg||!same(b.stock,e.before)||!c||c.arg!==e.arg||!same(c.stock,e.before)||!t?.valid||e.after.some(id=>!live.items.has(id)||(live.existingOnly.has(id)&&!e.before.includes(id))))fail('PokéMart stock changed or an item is not available. Reattach the latest source before editing.');
  if((c.dynamicTier&&e.scope!=='shared')||(c.dynamicFixed&&e.scope!=='isolated'))fail('Select an explicit shared badge tier or a fixed list for this clerk.');
  if(e.scope==='shared'){
   if(shared.has(e.arg))fail('Queue only one shared edit for the same stock table.');
   shared.add(e.arg);
   add(t.path,t.begin,t.end,t.dynamic?e.after.map(id=>'    '+id+',\n').join(''):stockLines(e.after,utf(files,t.path).includes('\r\n')?'\r\n':'\n'));
  }else{
   const src=utf(files,c.path), eol=src.includes('\r\n')?'\r\n':'\n';
   let i=1,name;do{name='PBMart_'+i++;}while(occupied.has(name));occupied.add(name);
   add(c.path,c.token,c.token+e.arg.length,name);
   add(c.path,src.length,src.length,eol+'\t.align 2'+eol+name+':'+eol+stockLines([...e.after,'ITEM_NONE'],eol));
  }
 }
 for(const [path,patches] of changes){
  let s=utf(files,path), prev=s.length;
  for(const p of patches.sort((a,b)=>b.start-a.start)){
   if(p.end>prev)fail('Overlapping PokéMart edits.');
   s=s.slice(0,p.start)+p.patch+s.slice(p.end);prev=p.start;
  }
  result.set(path,enc.encode(s));
 }
 return result;
}
