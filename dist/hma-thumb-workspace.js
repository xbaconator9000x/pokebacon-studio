// Bounded, explicit ARMv4T Thumb-1 instruction review for known code regions.
// No labels, directives, long BL, ARM-state code, automatic relocation or
// executable ownership inference. Only reviewed same-size byte overlays.
import {readROMHexRange,stageROMHex,hexState,formatHex} from './native-hex-workspace.js';
const MAX_CODE=256;
const CONDS=['eq','ne','cs','cc','mi','pl','vs','vc','hi','ls','ge','lt','gt','le'];
const ALU=['ands','eors','lsls','lsrs','asrs','adcs','sbcs','rors','tst','negs','cmp','cmn','orrs','muls','bics','mvns'];
const IMM=['movs','cmp','adds','subs'];
const SHIFT=['lsls','lsrs','asrs'];
const hx=n=>'0x'+n.toString(16).toUpperCase();
const eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const sext=(v,bits)=>(v<<(32-bits))>>(32-bits);
const reg=r=>'r'+r;
const fail=message=>{throw Error(message);};
const bounded=(source,at,length)=>{
 if(!(source instanceof Uint8Array)||source.length<512||source.length>32*1024*1024)fail('Open the matching original GBA ROM.');
 if(!Number.isInteger(at)||at<512||at%2||!Number.isInteger(length)||length<2||length%2||length>MAX_CODE||at+length>source.length)
  fail('Choose an even ROM offset after the header and an even code region of 2–256 bytes within the original ROM.');
};
const addr=(target,length,span=2)=>Number.isInteger(target)&&target>=512&&target%2===0&&target+span<=length;
function decode(w,at,limit){
 let text='',target=null;
 const rd=w&7,rs=(w>>3)&7,imm5=(w>>6)&31;
 if((w&0xe000)===0x0000&&(w&0x1800)!==0x1800){
  const op=(w>>11)&3; text=SHIFT[op]+' '+reg(rd)+', '+reg(rs)+', #'+((op&&imm5===0)?32:imm5);
 }else if((w&0xf800)===0x1800){
  const imm=!!(w&0x400),sub=!!(w&0x200);text=(sub?'subs':'adds')+' '+reg(rd)+', '+reg(rs)+', '+(imm?'#'+((w>>6)&7):reg((w>>6)&7));
 }else if((w&0xe000)===0x2000){
  text=IMM[(w>>11)&3]+' '+reg((w>>8)&7)+', #'+(w&255);
 }else if((w&0xfc00)===0x4000){
  text=ALU[(w>>6)&15]+' '+reg(rd)+', '+reg(rs);
 }else if(w===0x46c0){
  text='nop';
 }else if((w&0xff87)===0x4700&&((w>>3)&15)!==15){
  const rm=(w>>3)&15; text='bx '+(rm===14?'lr':reg(rm));
 }else if((w&0xf800)===0x4800){
  const delta=(w&255)*4;target=((at+4)&~3)+delta;
  if(addr(target,limit,4))text='ldr '+reg((w>>8)&7)+', [pc, #'+delta+']';
 }else if((w&0xe000)===0x6000){
  const byte=!!(w&0x1000),load=!!(w&0x800),size=byte?1:4;
  text=(load?'ldr':'str')+(byte?'b':'')+' '+reg(rd)+', ['+reg(rs)+', #'+(imm5*size)+']';
 }else if((w&0xf000)===0x8000){
  text=(w&0x800?'ldrh':'strh')+' '+reg(rd)+', ['+reg(rs)+', #'+(imm5*2)+']';
 }else if((w&0xf600)===0xb400){
  const pop=!!(w&0x800),list=[];for(let i=0;i<8;i++)if(w&(1<<i))list.push(reg(i));
  if(w&0x100)list.push(pop?'pc':'lr');
  if(list.length)text=(pop?'pop':'push')+' {'+list.join(', ')+'}';
 }else if((w&0xf000)===0xd000&&((w>>8)&15)<14){
  target=at+4+sext(w&255,8)*2;if(addr(target,limit))text='b'+CONDS[(w>>8)&15]+' '+hx(target);
 }else if((w&0xf800)===0xe000){
  target=at+4+sext(w&0x7ff,11)*2;if(addr(target,limit))text='b '+hx(target);
 }
 return {at,word:w,text:text||('.hword '+hx(w).padEnd(2,'0')),supported:!!text,target};
}
function decodeRegion(bytes,at,limit){
 let rows=[];for(let i=0;i<bytes.length;i+=2)rows.push(decode(bytes[i]|bytes[i+1]<<8,at+i,limit));return rows;
}
export function inspectThumbRegion(project,sourceId,source,at,length){
 bounded(source,at,length);const {before,current}=readROMHexRange(project,sourceId,source,at,length);
 return {at,length,before:Array.from(before),current:Array.from(current),original:decodeRegion(before,at,source.length),rows:decodeRegion(current,at,source.length)};
}
const low=s=>/^r[0-7]$/.test(s)?Number(s[1]):-1;
const number=s=>{
 if(!/^(?:0x[0-9a-f]+|[0-9]+)$/i.test(s))fail('Expected a nonnegative decimal or 0x-prefixed integer.');
 const n=Number(s);if(!Number.isSafeInteger(n))fail('Integer is outside the safe range.');return n;
};
const imm=(s,max,scale=1,min=0)=>{
 if(!s.startsWith('#'))fail('Use # before immediate values.');
 const n=number(s.slice(1));if(n<min||n>max||n%scale)fail('Immediate must be '+min+'–'+max+(scale>1?' and aligned to '+scale:'')+'.');return n;
};
const r=s=>{const n=low(s);if(n<0)fail('This encoding requires a low register r0–r7.');return n;};
function encode(line,at,limit){
 const s=line.toLowerCase().trim().replace(/\s+/g,' ');
 if(s==='nop')return 0x46c0;
 let m=s.match(/^bx (r(?:[0-9]|1[0-4])|lr)$/);if(m)return 0x4700|((m[1]==='lr'?14:Number(m[1].slice(1)))<<3);
 m=s.match(/^(push|pop) \{\s*([^}]+)\s*\}$/);if(m){
  const pop=m[1]==='pop',tokens=m[2].split(',').map(x=>x.trim()),seen=new Set();let mask=0;
  for(const t of tokens){const n=t===(pop?'pc':'lr')?8:r(t);if(seen.has(n))fail('Duplicate stack register.');seen.add(n);mask|=1<<n;}
  return (pop?0xbc00:0xb400)|mask;
 }
 m=s.match(/^(b|b[a-z]{2}) (0x[0-9a-f]+|[0-9]+)$/);if(m){
  const dst=number(m[2]),delta=dst-(at+4),cond=CONDS.indexOf(m[1].slice(1)),uncond=m[1]==='b',bits=uncond?11:8;
  if(!uncond&&cond<0)fail('Unsupported Thumb branch condition.');
  if(!addr(dst,limit)||delta%2||delta/2<-(1<<(bits-1))||delta/2>=(1<<(bits-1)))fail('Branch target is outside the original ROM or this signed PC-relative instruction range.');
  return (uncond?0xe000:0xd000|(cond<<8))|((delta/2)&((1<<bits)-1));
 }
 m=s.match(/^(ldr|str|ldrb|strb|ldrh|strh) (r[0-7]),\s*\[\s*(r[0-7]|pc),\s*(#[^\] ]+)\s*\]$/);if(m){
  const op=m[1],rd=r(m[2]),base=m[3];
  if(base==='pc'){
   if(op!=='ldr')fail('Only word LDR has this PC-relative literal encoding.');
   const n=imm(m[4],1020,4),dst=((at+4)&~3)+n;if(!addr(dst,limit,4))fail('PC-relative literal is outside the original ROM.');return 0x4800|rd<<8|n/4;
  }
  const rs=r(base),scale=op.endsWith('b')?1:op.endsWith('h')?2:4,n=imm(m[4],31*scale,scale),baseWord=scale===2?0x8000:scale===1?0x7000:0x6000;
  return baseWord|(op.startsWith('ldr')?0x800:0)|((n/scale)<<6)|rs<<3|rd;
 }
 m=s.match(/^(lsls|lsrs|asrs) (r[0-7]),\s*(r[0-7]),\s*(#[^ ]+)$/);if(m){
  const op=SHIFT.indexOf(m[1]),n=imm(m[4],op===0?31:32,1,op===0?0:1);return op<<11|(n&31)<<6|r(m[3])<<3|r(m[2]);
 }
 m=s.match(/^(adds|subs) (r[0-7]),\s*(r[0-7]),\s*(r[0-7]|#[^ ]+)$/);if(m){
  const isImm=m[4].startsWith('#'),n=isImm?imm(m[4],7):r(m[4]);return 0x1800|(isImm?0x400:0)|(m[1]==='subs'?0x200:0)|n<<6|r(m[3])<<3|r(m[2]);
 }
 m=s.match(/^(movs|cmp|adds|subs) (r[0-7]),\s*(#[^ ]+)$/);if(m)return 0x2000|IMM.indexOf(m[1])<<11|r(m[2])<<8|imm(m[3],255);
 m=s.match(/^([a-z]+) (r[0-7]),\s*(r[0-7])$/);if(m&&ALU.includes(m[1]))return 0x4000|ALU.indexOf(m[1])<<6|r(m[3])<<3|r(m[2]);
 fail('Unsupported or ambiguous Thumb-1 instruction. Use the displayed canonical syntax; no labels, directives, long BL, ARM-state code or implicit relocation.');
}
function knownOwners(project,sourceId,at,length){
 const state=hexState(project,sourceId),end=at+length,overlap=(p,n)=>Number.isInteger(p)&&Number.isInteger(n)&&n>0&&p<end&&at<p+n;
 const tables=state?.tables||[],repoints=state?.repoints||[],texts=state?.textRepoints||[];
 if(tables.some(t=>overlap(t.address,t.stride*t.count)))fail('Known typed-table ownership overlaps this code region. Edit it in the table tool.');
 if(repoints.some(p=>overlap(p.address,p.length)||(p.sites||[]).some(x=>overlap(x,4))||overlap(p.countSite,p.countWidth)||(p.extraCountSites||[]).some(x=>overlap(x.at,x.width))||(p.engineSites||[]).some(x=>overlap(x.at,2)))||
    texts.some(p=>overlap(p.address,p.original.length)||(p.sites||[]).some(x=>overlap(x,4))))
  fail('A queued table or text relocation owns part of this region. Resolve the staged ownership first.');
}
export function previewThumbAssembly(project,sourceId,source,{at,length,assembly}){
 const inspected=inspectThumbRegion(project,sourceId,source,at,length);knownOwners(project,sourceId,at,length);
 if(typeof assembly!=='string'||assembly.length>16384)fail('Assembly text exceeds the 16 KiB review limit.');
 const lines=assembly.split(/\r?\n/).map(x=>x.split(';',1)[0].trim()).filter(Boolean);
 if(lines.length*2!==length)fail('Code-size mismatch: '+(lines.length*2)+' bytes assembled for the selected '+length+'-byte region. No resize or relocation is performed.');
 if(inspected.original.some(row=>!row.supported)||inspected.rows.some(row=>!row.supported))fail('The original or staged region contains unsupported or multi-halfword code. Inspect only; select an independently reviewed supported instruction region.');
 const out=new Uint8Array(length);
 for(let i=0;i<lines.length;i++){
  if(lines[i].length>128)fail('Instruction line '+(i+1)+' exceeds 128 characters.');
  let word;try{word=encode(lines[i],at+i*2,source.length);}catch(e){fail('Line '+(i+1)+': '+e.message);}
  if(!decode(word,at+i*2,source.length).supported)fail('Instruction line '+(i+1)+' cannot be safely decoded.');
  out[i*2]=word&255;out[i*2+1]=word>>8;
 }
 if(eq(out,inspected.current))fail('No code bytes changed.');
 return {sourceId,at,length,assembly,before:inspected.before,current:inspected.current,replacement:Array.from(out),rows:decodeRegion(out,at,source.length),hex:formatHex(out)};
}
export function applyReviewedThumbAssembly(project,sourceId,source,review){
 if(!review||review.sourceId!==sourceId)fail('Assembly review belongs to another opened source.');
 const next=previewThumbAssembly(project,sourceId,source,review);
 if(!['before','current','replacement'].every(k=>Array.isArray(review[k])&&eq(review[k],next[k])))fail('Assembly review is stale. Inspect and preview the exact current source again.');
 return stageROMHex(project,sourceId,source,next.at,Uint8Array.from(next.replacement));
}
