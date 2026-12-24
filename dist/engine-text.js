import {regionProfile} from './region-map.js';
import {decodeScriptText} from './script-engine.js';
import {encodedText} from './item-maker.js';
const STOCK='3d0c79f1627022e18765766f6cb5ea067f6b5bf7dca115552189ad65a5c3a8ac';
export const STOCK_EMERALD_MENU_SHA='a9dec84dfe7f62ab2220bafaef7479da0929d066ece16a6885f6226db19085af';
const START=['Pokédex','Pokémon','Bag','Player','Save','Options','Exit','Retire','Link player'];
const OPTIONS=['Text speed','Battle scene','Battle style','Sound','Button mode','Frame','Cancel','Slow speed','Medium speed','Fast speed','Battle scene on','Battle scene off','Shift style','Set style','Mono sound','Stereo sound','Help buttons','L/R buttons','L = A buttons'];
// Stock English Emerald has PokéNav and three Frontier-specific actions,
// unlike FRLG's table. Choice labels are deliberately not inferred.
const EMERALD_START=[['Pokédex','POKéDEX'],['Pokémon','POKéMON'],['Bag','BAG'],['PokéNav','POKéNAV'],['Player','{PLAYER}'],['Save','SAVE'],['Options','OPTION'],['Exit','EXIT'],['Safari retire','RETIRE'],['Link player','{PLAYER}'],['Frontier rest','REST'],['Frontier retire','RETIRE'],['Pyramid bag','BAG']];
const EMERALD_OPTIONS=[['Text speed','TEXT SPEED'],['Battle scene','BATTLE SCENE'],['Battle style','BATTLE STYLE'],['Sound','SOUND'],['Button mode','BUTTON MODE'],['Frame','FRAME'],['Cancel','CANCEL']];
function readStockEmeraldTexts(reader){
 const groups=[{name:'START menu',at:0x510540,stride:8,labels:EMERALD_START},{name:'Options',at:0x55c664,stride:4,labels:EMERALD_OPTIONS}],rows=[];
 const callbacks=[0x0809fbb5,0x0809fbf1,0x0809fc25,0x0809fc59,0x0809fc8d,0x0809fcfd,0x0809fd21,0x0809fd65,0x0809fd75,0x0809fd89,0x0809fcfd,0x0809fdc1,0x0809fdf5];
 const addresses=[[0x5ee6c3,0x5ee6cb,0x5ee6d3,0x5ee6d7,0x5ee6df,0x5ee6e2,0x5ee6e7,0x5ee6ee,0x5ee6f3,0x5ee6df,0x5ee6fa,0x5ee6f3,0x5ee6d3],[0x5ee590,0x5ee59b,0x5ee5a8,0x5ee5b5,0x5ee5c8,0x5ee5bb,0x5ee5c1]];
 for(const [g,group]of groups.entries())for(const [i,[name,expected]]of group.labels.entries()){const reference=group.at+i*group.stride,address=reader.ptr(reference);if(address!==addresses[g][i]||!g&&reader.u32(reference+4)!==callbacks[i])throw Error('The English Emerald menu table failed verification.');const text=decodeScriptText(reader.bytes,address).text;if(text!==expected)throw Error('The English Emerald menu label failed verification.');rows.push({id:g+':'+i,group:group.name,name,address,reference,text,maxChars:12});}
 return rows;
}
function readFixedEngineTexts(reader,hash){if(hash===STOCK_EMERALD_MENU_SHA)return readStockEmeraldTexts(reader);if(regionProfile(hash).engine==='emerald')throw Error('Menu text editing needs an Emerald text adapter.');const stock=hash===STOCK,groups=[{name:'START menu',at:stock?0x3a7344:0x3cb890,stride:8,labels:START},{name:'Options',at:stock?0x3cc314:0x3f0b60,stride:4,labels:OPTIONS}],rows=[];for(const [g,group]of groups.entries())for(const [i,name]of group.labels.entries()){const ref=group.at+i*group.stride,address=reader.u32(ref)-0x08000000;if(address<512||address>=reader.bytes.length)throw Error('The native menu text table failed verification.');if(!g){const fn=reader.u32(ref+4);if(!(fn&1)||fn<0x08000000||fn>=0x0a000000)throw Error('The START menu callback failed verification.');}const text=decodeScriptText(reader.bytes,address).text;if(!text||text.length>100)throw Error('Unsupported native menu label.');rows.push({id:g+':'+i,group:group.name,name,address,reference:ref,text,maxChars:g&&i>=7?6:12});}return rows;}
export function engineTextBytes(row,text){if(typeof text!=='string'||!text.trim()||text.length>row.maxChars||/[\r\n]|\\[npl]|\{(?!PLAYER\})/.test(text))throw Error('Keep this label to '+row.maxChars+' characters and one line.');const tokens=s=>s.match(/\{[^}]+\}/g)||[];if(tokens(text).join()!==tokens(row.text).join())throw Error('Keep the native player-name placeholder.');return encodedText(text);}
export function engineTextWorkshop(api){const $=s=>document.querySelector(s),esc=api.esc;let rows,reader,hash;function open(){const session=api.session();if(!session)throw Error('Open the original ROM first.');reader=session.reader;hash=session.id;rows=readEngineTexts(reader,hash);api.modal('Native menu text',`<p>Edit the START menu and Options labels. Each edit changes its verified table entry; other uses of the same source text retain their wording.</p>${rows.map(r=>`<button type="button" class="studio-record" data-engine-text="${r.id}"><span><b>${esc(r.group+' · '+r.name)}</b><small>${esc(api.project().textEdits?.[hash]?.['engine:'+r.id]?.text??r.text)}</small></span></button>`).join('')}`,null,'Done');document.querySelectorAll('[data-engine-text]').forEach(b=>b.onclick=()=>edit(rows.find(r=>r.id===b.dataset.engineText)));}
 function edit(row){const prior=api.project().textEdits?.[hash]?.['engine:'+row.id];api.modal(row.group+' · '+row.name,`<label>Label<input id="engineTextValue" maxlength="${row.maxChars}" value="${esc(prior?.text??row.text)}"></label><p>One line, up to ${row.maxChars} characters. Player-name placeholders must remain.</p><p id="engineTextError" role="status"></p><button id="engineTextReset" type="button">Restore source label</button>`,()=>{const text=$('#engineTextValue').value;try{engineTextBytes(row,text);}catch(e){$('#engineTextError').textContent=e.message;return false;}api.change(()=>{api.project().textEdits??={};api.project().textEdits[hash]??={};api.project().textEdits[hash]['engine:'+row.id]={kind:'engine',slotId:row.id,original:row.text,text,references:[row.reference]};});open();},'Save label');$('#engineTextReset').onclick=()=>{api.change(()=>{if(api.project().textEdits?.[hash])delete api.project().textEdits[hash]['engine:'+row.id];});open();};}return{open};}

const menuCache=new WeakMap();
function tryMenuText(bytes,address){try{return decodeScriptText(bytes,address).text;}catch{return '';}}
export function readEngineTexts(reader,hash){if(menuCache.has(reader))return menuCache.get(reader);if(hash===STOCK_EMERALD_MENU_SHA){const rows=readStockEmeraldTexts(reader);menuCache.set(reader,rows);return rows;}try{const rows=readFixedEngineTexts(reader,hash);menuCache.set(reader,rows);return rows;}catch{}
 const norm=s=>s.toLowerCase().replaceAll('é','e').replace(/[^a-z]/g,''),groups=[{name:'START menu',stride:8,labels:START},{name:'Options',stride:4,labels:OPTIONS}],rows=[];
 let emeraldStart=false;
 for(const[g,group]of groups.entries()){
  const candidates=[];for(let at=512;at<reader.size-group.labels.length*group.stride;at+=4){const p=reader.ptr(at);if(p<512||p>=reader.size)continue;const first=reader.u8(p);if(first!==0xca&&first!==0xce&&first!==0xda&&first!==0xe8)continue;let good=true;for(let i=0;i<3;i++){const ref=at+i*group.stride,q=reader.ptr(ref);if(!reader.valid(q,1)||!reader.bytes.subarray(q,q+80).includes(255)||norm(tryMenuText(reader.bytes,q))!==norm(group.labels[i])){good=false;break;}}if(good)candidates.push(at);}
  const valid=[];for(const at of candidates)try{
   // A PokéNav fourth action identifies an Emerald-style table. Never label
   // its shifted entries using FireRed names or guess expansion-only actions.
   const emerald=!g?norm(tryMenuText(reader.bytes,reader.ptr(at+3*group.stride)))==='pokenav':emeraldStart;
   const labels=emerald?(g?EMERALD_OPTIONS:EMERALD_START):group.labels.map(name=>[name,null]);
   const out=[];for(const[i,[name,expected]]of labels.entries()){const ref=at+i*group.stride,address=reader.ptr(ref);if(!reader.valid(address,1))throw Error('Invalid menu row');const text=decodeScriptText(reader.bytes,address).text;if(!text||text.length>100||expected!==null&&norm(text)!==norm(expected))throw Error('Invalid menu row');if(!g){const fn=reader.u32(ref+4);if(!(fn&1)||!reader.valid(fn-0x08000001,2))throw Error('Invalid menu callback');}out.push({id:g+':'+i,group:group.name,name,address,reference:ref,text,maxChars:g&&i>=7?6:12});}
   valid.push({out,emerald});
  }catch{}
  if(valid.length===1){rows.push(...valid[0].out);if(!g)emeraldStart=valid[0].emerald;}
 }
 if(!rows.length)throw Error('This ROM’s menu label tables could not be verified. Original English Emerald (USA) supports START and Options labels; modified builds may require a separate adapter. ROM dialogue remains available.');menuCache.set(reader,rows);return rows;
}
