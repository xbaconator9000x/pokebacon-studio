const enc = new TextEncoder();
const table = Array.from({length: 256}, (_, n) => {for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0;});
export function crc32(bytes) {let n = 0xffffffff; for (const b of bytes) n = table[(n ^ b) & 255] ^ (n >>> 8); return (n ^ 0xffffffff) >>> 0;}
export function makeZip(entries) {
  const parts = [], records = []; let offset = 0;
  const now = new Date(), date = ((Math.max(1980,now.getFullYear()) - 1980) << 9) | ((now.getMonth()+1) << 5) | now.getDate(), time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  for (const [name, value] of entries) {
    const filename = enc.encode(name), data = typeof value === 'string' ? enc.encode(value) : value;
    const head = new Uint8Array(30 + filename.length), v = new DataView(head.buffer), crc = crc32(data);
    v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint16(10,time,true);v.setUint16(12,date,true);v.setUint32(14,crc,true);v.setUint32(18,data.length,true);v.setUint32(22,data.length,true);v.setUint16(26,filename.length,true);head.set(filename,30);
    parts.push(head,data);
    const rec = new Uint8Array(46 + filename.length), c = new DataView(rec.buffer);
    c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x800,true);c.setUint16(12,time,true);c.setUint16(14,date,true);c.setUint32(16,crc,true);c.setUint32(20,data.length,true);c.setUint32(24,data.length,true);c.setUint16(28,filename.length,true);c.setUint32(42,offset,true);rec.set(filename,46);
    records.push(rec); offset += head.length + data.length;
  }
  const end = new Uint8Array(22), e = new DataView(end.buffer), centralSize = records.reduce((n,r) => n+r.length,0);
  e.setUint32(0,0x06054b50,true);e.setUint16(8,entries.length,true);e.setUint16(10,entries.length,true);e.setUint32(12,centralSize,true);e.setUint32(16,offset,true);
  return new Blob([...parts,...records,end],{type:'application/zip'});
}

// Compress incrementally and yield during checksums; large ROM archives must not
// block the WebView or pass three uncompressed copies through the Android bridge.
export async function makeZipAsync(entries,{
 progress=()=>{},yieldTask=()=>new Promise(resolve=>setTimeout(resolve,0)),compact=false,
 compressorFactory=()=>new CompressionStream('deflate-raw')
}={}){
 const parts=[],records=[];let offset=0;const now=new Date(),date=((Math.max(1980,now.getFullYear())-1980)<<9)|((now.getMonth()+1)<<5)|now.getDate(),time=(now.getHours()<<11)|(now.getMinutes()<<5)|(now.getSeconds()>>1);
 // A decomp has tens of thousands of tiny files. Yielding twice per entry
 // incurs minutes of timer-clamping overhead; yield by time or file batch.
 let lastYield=performance.now(),compressionAvailable=true;
 const maybeYield=async(force=false)=>{if(force||!compact||performance.now()-lastYield>=24){await yieldTask();lastYield=performance.now();}};
 for(let index=0;index<entries.length;index++){
  const[name,value]=entries[index],filename=enc.encode(name);
  if(!compact||index%32===0||index===entries.length-1){progress(`Packing ${name} (${index+1}/${entries.length})…`);await maybeYield(true);}
  const data=value instanceof Blob?value:new Blob([value]);let crc=0xffffffff;
  // The usual source entries are already typed bytes. Avoid creating a
  // separate stream reader for every small file; still yield for larger data.
  if(value instanceof Uint8Array&&value.length<=1024*1024){
   for(let start=0;start<value.length;start+=262144){const end=Math.min(start+262144,value.length);for(let i=start;i<end;i++)crc=table[(crc^value[i])&255]^(crc>>>8);await maybeYield();}
  }else{
   const input=data.stream().getReader();
   try{for(;;){const{value:chunk,done}=await input.read();if(done)break;for(let i=0;i<chunk.length;i++)crc=table[(crc^chunk[i])&255]^(crc>>>8);await maybeYield();}}finally{input.releaseLock();}
  }
  crc=(crc^0xffffffff)>>>0;
  let method=0,packed=data;
  if(!compact||(compressionAvailable&&data.size>=64)){
   let compressor;
   try{compressor=compressorFactory();}
   catch{if(!compact)throw Error('Compressed ROM archives need an updated Android System WebView. Save the .gba and matching .json separately on this device.');compressionAvailable=false;}
   if(compressor){
    const candidate=await new Response(data.stream().pipeThrough(compressor)).blob();
    if(!compact||candidate.size<data.size){packed=candidate;method=8;}
   }
  }
  // Stored entries and raw deflate are both standard ZIP methods, supported
  // by the existing importer and ordinary desktop ZIP readers.
  const head=new Uint8Array(30+filename.length),v=new DataView(head.buffer);
  v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint16(8,method,true);v.setUint16(10,time,true);v.setUint16(12,date,true);v.setUint32(14,crc,true);v.setUint32(18,packed.size,true);v.setUint32(22,data.size,true);v.setUint16(26,filename.length,true);head.set(filename,30);parts.push(head,packed);
  const rec=new Uint8Array(46+filename.length),c=new DataView(rec.buffer);c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x800,true);c.setUint16(10,method,true);c.setUint16(12,time,true);c.setUint16(14,date,true);c.setUint32(16,crc,true);c.setUint32(20,packed.size,true);c.setUint32(24,data.size,true);c.setUint16(28,filename.length,true);c.setUint32(42,offset,true);rec.set(filename,46);records.push(rec);offset+=head.length+packed.size;
 }
 const end=new Uint8Array(22),e=new DataView(end.buffer),centralSize=records.reduce((n,r)=>n+r.length,0);e.setUint32(0,0x06054b50,true);e.setUint16(8,entries.length,true);e.setUint16(10,entries.length,true);e.setUint32(12,centralSize,true);e.setUint32(16,offset,true);return new Blob([...parts,...records,end],{type:'application/zip'});
}
