// Non-destructive, deterministic offline PCM effects for short creature cries.
// Signed 8-bit mono is the storage convention shared by the native cry writer.
export const CRY_LIMITS=Object.freeze({minRate:4000,maxRate:32000,maxSamples:65536,maxSeconds:3});
export const CRY_DEFAULTS=Object.freeze({speed:100,pitch:0,bend:0,vibratoRate:5,vibratoDepth:0,gain:100,attack:0,release:0,lowpass:100,highpass:0,drive:0,crush:8,echoDelay:100,echoMix:0,echoFeedback:25,reverse:false,normalize:false,independentTempo:false});
const bounds={speed:[50,200],pitch:[-12,12],bend:[-12,12],vibratoRate:[1,20],vibratoDepth:[0,6],gain:[0,200],attack:[0,500],release:[0,500],lowpass:[5,100],highpass:[0,95],drive:[0,100],crush:[2,8],echoDelay:[20,400],echoMix:[0,70],echoFeedback:[0,70]};
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
export function validateCryRecipe(value={}){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!Object.hasOwn(CRY_DEFAULTS,k)))throw Error('Invalid cry effect settings.');
 const p={...CRY_DEFAULTS,...value};
 for(const [k,[min,max]] of Object.entries(bounds))if(!Number.isFinite(p[k])||p[k]<min||p[k]>max||(k==='crush'&&!Number.isInteger(p[k])))throw Error('Cry effect setting out of range: '+k);
 for(const k of ['reverse','normalize','independentTempo'])if(typeof p[k]!=='boolean')throw Error('Invalid cry effect setting: '+k);
 return p;
}
export function encodeCryRecipe(value){
 return JSON.stringify({format:'pokebacon-cry-effects',version:1,effects:validateCryRecipe(value)},null,2);
}
export function decodeCryRecipe(raw){
 if(typeof raw!=='string'||raw.length>10000)throw Error('Use a cry effects JSON preset under 10 KB.');
 let p;try{p=JSON.parse(raw);}catch{throw Error('Invalid cry effects JSON.');}
 if(!p||p.format!=='pokebacon-cry-effects'||p.version!==1||!p.effects||Object.keys(p).some(k=>!['format','version','effects'].includes(k)))throw Error('Unsupported cry effects preset.');
 return validateCryRecipe(p.effects);
}
// Bounded waveform-similarity overlap-add. Preserve local oscillation rate
// while changing duration; align neighbouring grains by overlap correlation.
// This is a short-effect approximation, not a studio-grade phase vocoder.
function stretchCry(wave,target,rate){
 if(wave.length===target)return wave;
 const grain=Math.max(32,Math.round(rate*.024)),hop=Math.floor(grain/2),search=Math.max(4,Math.round(rate*.004));
 if(wave.length<grain||target<grain)throw Error('Independent tempo needs at least 24 ms of input and output. Use linked mode for very short cries.');
 const output=new Float64Array(target),weight=new Float64Array(target);
 const ratio=wave.length/target,at=i=>wave[clamp(i,0,wave.length-1)];
 let previous=null;
 for(let center=0;center<target+hop;center+=hop){
  const nominal=Math.round(center*ratio);let best=nominal,bestError=Infinity;
  if(previous!==null&&nominal>=grain&&nominal+grain<wave.length){
   // Compare the overlap with the preceding grain using a fixed subsample.
   for(let delta=-search;delta<=search;delta+=Math.max(1,Math.floor(search/12))){
    const candidate=nominal+delta;let error=0;
    for(let j=0;j<hop;j+=Math.max(1,Math.floor(hop/24))){
     const d=at(candidate-hop+j)-at(previous+j);error+=d*d;
    }
    if(error<bestError){bestError=error;best=candidate;}
   }
  }
  for(let j=-hop;j<hop;j++){
   const o=center+j;if(o<0||o>=target)continue;
   const w=.5+.5*Math.cos(Math.PI*j/hop);
   output[o]+=w*at(best+j);weight[o]+=w;
  }
  previous=best;
 }
 return Array.from(output,(v,i)=>v/Math.max(weight[i],1e-9));
}
export function renderCry(sample,recipe){
 const p=validateCryRecipe(recipe);
 if(!(sample?.pcm instanceof Uint8Array)||!sample.pcm.length||sample.pcm.length>262144||!Number.isFinite(sample.rate)||sample.rate<1000||sample.rate>192000)throw Error('Invalid source cry sample.');
 const rate=clamp(Math.round(sample.rate),CRY_LIMITS.minRate,CRY_LIMITS.maxRate),limit=Math.min(CRY_LIMITS.maxSamples,rate*CRY_LIMITS.maxSeconds);
 const n=sample.pcm.length,base=sample.rate/rate*(p.independentTempo?1:p.speed/100)*2**(p.pitch/12),target=Math.max(1,Math.round(n/sample.rate*rate/(p.speed/100)));
 if(p.independentTempo&&target>limit)throw Error('Independent tempo exceeds the native cry limit. Increase speed or trim the source.');
 const read=i=>(sample.pcm[p.reverse?n-1-i:i]<<24>>24)/128;
 // Variable-rate interpolation: speed and pitch deliberately linked. Bend is
 // applied across source progress; vibrato is evaluated over output time.
 // Average multiple source positions when skipping to reduce resampling aliasing.
 let wave=[];let pos=0;
 while(pos<n){
  if(wave.length>=(p.independentTempo?262144:limit))throw Error('Cry exceeds the native 3-second or 65,536-byte limit. Increase speed, pitch or trim the original first.');
  const t=wave.length/rate;
  const delta=base*2**((p.bend*(pos/Math.max(1,n-1))+p.vibratoDepth*Math.sin(2*Math.PI*p.vibratoRate*t))/12);
  const taps=Math.max(1,Math.min(64,Math.ceil(delta))),span=Math.max(0,delta-1);
  let sum=0;for(let t=0;t<taps;t++){
   const at=Math.min(n-1,pos+(taps===1?0:span*t/(taps-1))),i=Math.floor(at),f=at-i;
   sum+=read(i)*(1-f)+read(Math.min(i+1,n-1))*f;
  }
  wave.push(sum/taps);pos+=delta;
 }
 if(p.independentTempo)wave=stretchCry(wave,target,rate);
 // Envelope in milliseconds over rendered time, not original time.
 const attack=Math.round(p.attack*rate/1000),release=Math.round(p.release*rate/1000);
 // Single pole high/low-pass. Percentages are fractions of Nyquist.
 const lp=1-Math.exp(-Math.PI*p.lowpass/100),hp=1-Math.exp(-Math.PI*p.highpass/100);
 const delay=Math.max(1,Math.round(p.echoDelay*rate/1000)),mix=p.echoMix/100,feedback=p.echoFeedback/100;
 // Two audible delay repeats, decay determined by feedback. No silent tail
 // for a disabled echo. Reject oversize rather than clipping the cry.
 const length=wave.length+(mix?delay*(feedback?2:1):0);
 if(length>limit)throw Error('Echo tail exceeds the native cry limit. Reduce delay or trim the source.');
 const result=new Float64Array(length),delayLine=mix?new Float64Array(delay):null;let lo=0,hi=0,peak=0;
 const drive=p.drive/100*12,levels=2**(p.crush-1);
 for(let i=0;i<length;i++){
  let x=i<wave.length?wave[i]:0;
  if(p.highpass){hi+=hp*(x-hi);x-=hi;}
  if(p.lowpass!==100){lo+=lp*(x-lo);x=lo;}
  if(drive)x=Math.tanh(x*(1+drive))/Math.tanh(1+drive);
  if(p.crush!==8)x=Math.round(x*levels)/levels;
  if(i<wave.length)x*=Math.min(1,attack?i/attack:1,release?(wave.length-1-i)/release:1);
  if(delayLine){const index=i%delay,previous=delayLine[index];delayLine[index]=x+feedback*previous;x+=mix*previous;}
  result[i]=x;peak=Math.max(peak,Math.abs(x));
 }
 const gain=p.gain/100*(p.normalize&&peak?120/128/peak:1);let clipped=0;
 const pcm=Uint8Array.from(result,x=>{const v=Math.round(x*gain*128);if(v< -128||v>127)clipped++;return clamp(v,-128,127)&255;});
 return{rate,pcm,clipped,seconds:pcm.length/rate};
}
