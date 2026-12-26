import {makePokedaisyKit} from './pokedaisy-kit.js';
const MAX=0x2000000;
function read(file){
 if(!file||!file.name.toLowerCase().endsWith('.gba')||file.size<0x200||file.size>MAX)throw Error('Choose an unzipped standard .gba file (up to 32 MB).');
 return file.arrayBuffer().then(b=>new Uint8Array(b));
}
// Operates on the selected *final* file or the exact captured plain-export
// bytes. No ROM upload, no patch to the game, no changing project/history.
export function openPokedaisyKit({modal,esc,save,toast,source=null,target=null,filename='',projectName=''}){
 const bound=source instanceof Uint8Array&&target instanceof Uint8Array;
 const name=String(projectName||filename.replace(/\.gba$/i,'')||'My Hack').slice(0,64);
 const id=('user.'+name.toLowerCase().replace(/[^a-z0-9._-]+/g,'-').replace(/^-+|-+$/g,'')).slice(0,64);
 modal('PokéDaisy game kit',`<p>Make a small <b>.pdkit</b> for PokéDaisy 1.7.2 or newer. It contains the final game's checksums and verified layout facts, never its ROM, saves or art. Keep your original and edited ROM files separately.</p>
 <p class="callout">Supported originals: exact English retail FireRed 1.0, Emerald 1.0, LeafGreen 1.1, Ruby 1.1 and Sapphire 1.2, plus exact Ghost Grey 1.0.5 and Heart &amp; Soul 2.0.6 and Radical Red 4.1. Fixed Pokémon, move and item names, base stats/types, move power/type/accuracy/PP/chance, item prices and reviewed fixed-table evolutions in the six reviewed stock-layout profiles (unused item rows are not supported in the added LeafGreen/Ruby/Sapphire profiles). The evolution layout is checked against the actual final file, including its first level-up; if the companion cannot represent that probe, the exporter refuses instead of making a blank evolution Dex. Heart &amp; Soul supports only existing inline species names, stats/types and packed move power/type; its original expansion evolution tables remain untouched. Radical Red supports existing stats/types, move power/type and item prices only; its original CFRU evolution reader is inherited. Ghost Grey uses its reviewed native expanded move table and Fairy type, but TM compatibility and companion gameplay remain unverified. Other edits, source rebuilds, relocated tables, unsupported systems and unknown layouts are refused. Actual PokéDaisy companion gameplay is not yet verified.</p>
 ${bound?'<p>Using this exact plain .gba output and its original source. An editable embedded .gba has different bytes and needs a separate kit.</p>':`<label>Clean original ROM<input id="pdKitBase" type="file" accept=".gba"></label><label>Final ROM (.gba) to use with PokéDaisy<input id="pdKitFinal" type="file" accept=".gba"></label>`}
 <label>Kit ID<input id="pdKitId" maxlength="64" value="${esc(id)}"></label>
 <label>Kit name<input id="pdKitName" maxlength="64" value="${esc(name)}"></label>
 <label>Author<input id="pdKitAuthor" maxlength="64" placeholder="Your name"></label>
 <label>Game title<input id="pdKitTitle" maxlength="64" value="${esc(name)}"></label>
 <label>Game version (optional)<input id="pdKitGameVersion" maxlength="64"></label>
 <label>Kit revision<input id="pdKitVersion" type="number" min="1" max="1000000" value="1"></label>
 <p class="hint-line">Open the resulting file in PokéDaisy, or choose Add a game kit. Use the exact final ROM. Test the companion against the game's own screens on a disposable save first.</p><p id="pdKitStatus" role="status" class="hint-line"></p><button id="pdKitExport" type="button" class="primary">Check & save .pdkit</button>`);
 const $=id=>document.getElementById(id),status=$('pdKitStatus'),button=$('pdKitExport');let running=false;
 button.onclick=async()=>{
  if(running)return;running=true;button.disabled=true;status.textContent='Checking exact original and final ROM…';
  try{
   const [a,b]=bound?[source,target]:await Promise.all([read($('pdKitBase').files[0]),read($('pdKitFinal').files[0])]);
   const result=await makePokedaisyKit(a,b,{id:$('pdKitId').value,name:$('pdKitName').value,author:$('pdKitAuthor').value,title:$('pdKitTitle').value,gameVersion:$('pdKitGameVersion').value,version:Number($('pdKitVersion').value)});
   status.textContent=result.profile+' · '+result.edits.changedBytes+' reviewed changed bytes · final CRC32 '+result.facts.crc32+' · SHA-1 '+result.facts.sha1+'. Saving a candidate game kit…';
   await save(result.blob,result.filename);status.textContent='Candidate kit saved. Final ROM CRC32 '+result.facts.crc32+'. '+(result.evolution.scheme==='HNS_INHERITED'?'Inherited Heart & Soul evolution reader; original tables unchanged. ':result.evolution.scheme==='RR_INHERITED'?'Inherited Radical Red CFRU evolution reader; original tables unchanged. ':'Evolution probe Lv '+result.evolution.probeLevel+' · ')+result.evolution.edgeCount+' native evolution records across '+result.evolution.sourceCount+' species. Check native companion data before sharing.';toast?.('PokéDaisy candidate kit saved.');
  }catch(e){status.textContent='Kit not saved: '+e.message;}finally{button.disabled=false;running=false;}
 };
}
