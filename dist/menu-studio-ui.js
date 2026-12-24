// Menu Studio is a family-by-family design workspace. Actual native assets are
// read from local donor files only. The portable metadata never embeds those files.
import {MENU_FAMILIES, menuStudioFor, newMenuStudio, draftMenu, validateMenuStudio, inspectMenuDonor,
 catalogueMenuDonors, catalogueFamilies, useMenuDonor, battleTemplateCompatibility, prepareNativeBattleTemplate, reviewedBattlePanel, prepareStartMenuPosition, moveStartMenuDraft} from './menu-studio-model.js';
import {prepareScreenPalette,nativeScreenPaletteSize} from './menu-screen-palette.js';
import {preparePartyPalette} from './menu-party-palette.js';
import {drawPanel} from './battle-panel.js';
import {authoring} from './authoring-model.js';
import {editsFor} from './game-edits.js';
import {screenshotPNG, loadScreenImage} from './ui-captures.js';

const PALETTE_SCREEN_LABELS={party:'party background',summary:'summary background',dex:'Hoenn Pokédex background',bag:'bag background'};
const NATIVE_LABELS={menu:['startMenu','Start menu editor'],bag:['bagScreen','Bag editor'],trainer:['trainerCard','Trainer card editor'],options:['optionsScreen','Options editor'],battle:['battlePanel','Battle panel pixel editor']};
export function menuStudioEditor(api,openDesigner){
  const $=s=>document.querySelector(s),esc=api.esc;
  let family='battle', selected=0, pack, target, targetInfo, targetInspection, partyBank=1, loaded=new Map(), undo=[],redo=[],generation=0,view='action',references=new Map(), mode='design';
  const current=()=>pack.menus[family]||draftMenu(family);
  const activeDonor=()=>loaded.get(current().donor?.sha256);
  const copy=v=>structuredClone(v);
  const snapshot=()=>({pack:copy(pack),native:targetInfo?{battlePanel:copy(editsFor(api.project(),targetInfo.sha256)?.battlePanel??null),partyPalette:copy(editsFor(api.project(),targetInfo.sha256)?.partyPalette??null),summaryPalette:copy(editsFor(api.project(),targetInfo.sha256)?.summaryPalette??null),dexPalette:copy(editsFor(api.project(),targetInfo.sha256)?.dexPalette??null),bagPalette:copy(editsFor(api.project(),targetInfo.sha256)?.bagPalette??null),startMenu:copy(editsFor(api.project(),targetInfo.sha256)?.startMenu??null)}:null,sourceSha:targetInfo?.sha256??null});
  const save=(next,nativeChange=null)=>{
    validateMenuStudio(next);
    api.change(()=>{
      const p=api.project(), a=authoring(p);
      a.presentation??={texts:{},scenes:[],playerLooks:[]};a.presentation.menuStudio=copy(next);
      if(nativeChange){
        const edits=editsFor(p,nativeChange.sourceSha,true);
        for(const [kind,edit] of Object.entries(nativeChange.writes)){if(edit&&Object.keys(edit).length)edits[kind]=copy(edit);else delete edits[kind];}
      }
    });
    pack=copy(next);
  };
  const commit=(next,nativeChange=null)=>{
    const prior=snapshot();
    save(next,nativeChange);
    undo.push(prior);undo=undo.slice(-40);redo=[];
  };
  function changeRow(fn){
    const next=copy(pack), row=copy(current());fn(row);next.menus[family]=row;commit(next);render();
  }
  function step(from,to){
    if(!from.length)return;
    try{
      const previous=from.at(-1);
      const nativeChange=targetInfo&&previous.sourceSha===targetInfo.sha256?{sourceSha:previous.sourceSha,writes:previous.native}:null;
      const now=snapshot();save(previous.pack,nativeChange);from.pop();to.push(now);
      selected=Math.min(selected,current().elements.length-1);render();
    }catch(error){api.error(error);}
  }
  function tryAction(fn){return async event=>{try{await fn(event);}catch(error){api.error(error);}};}
  function render(first=false){
    const reference=references.get(family),row=current(),e=row.elements[Math.min(selected,row.elements.length-1)],d=activeDonor();
    const nativeBattle=d?.fit?.ok&&family==='battle'&&row.donor?.sha256===d.inspection.info.sha256;
    const paletteFamily=Object.hasOwn(PALETTE_SCREEN_LABELS,family),paletteLabel=PALETTE_SCREEN_LABELS[family],banks=(family==='party'?176:nativeScreenPaletteSize[family])/16;
    if(paletteFamily&&partyBank>=banks)partyBank=0;
    const nativeParty=paletteFamily&&targetInspection?.families[family]?.palette&&d?.inspection.families[family]?.palette&&row.nativePalette?.length===banks*16;
    const nativeMenu=family==='menu'&&targetInspection?.families.menu?.limits&&d?.inspection.families.menu?.limits&&row.elements.some(e=>e.id==='main-window');
    const windowElement=row.elements.find(e=>e.id==='main-window'),targetLimits=targetInspection?.families.menu?.limits;
    const native=nativeBattle||nativeParty||nativeMenu;
    const actual=mode==='panel'&&family==='battle'&&d?.panel;const paletteView=mode==='party-palette'&&paletteFamily&&row.nativePalette;
    const catalogue=[...catalogueMenuDonors(),...[...loaded.values()].map(l=>l.inspection.info).filter(i=>!catalogueMenuDonors().some(s=>s.sha256===i.sha256))];
    if(row.donor&&!catalogue.some(s=>s.sha256===row.donor.sha256))catalogue.push(row.donor);
    const opt=(v,text,on)=>'<option value="'+esc(v)+'" '+(on?'selected':'')+'>'+esc(text)+'</option>';
    const nativeLink=NATIVE_LABELS[family];
    const state=targetInfo?(targetInfo.game==='unknown'?'Unreviewed target: '+targetInfo.name:targetInfo.name+' · '+targetInfo.revision):'No target ROM opened';
    ((first?api.modal:api.modal.replace)||api.modal)('Menu Studio',
      '<div class="menu-studio"><p class="hint-line"><strong>Target:</strong> '+esc(state)+'. Choose a different donor for each screen. Design templates are portable; only reviewed native actions alter the ROM.</p>'+
      '<div class="field-row"><label>Menu<select id="menuStudioFamily" aria-label="Menu family">'+Object.entries(MENU_FAMILIES).map(([k,n])=>opt(k,n,k===family)).join('')+'</select></label></div>'+
      '<label>Donor style<select id="menuStudioDonor" aria-label="Donor style">'+opt('', 'Current target / custom design', !row.donor)+catalogue.map(i=>opt(i.sha256,i.name+' · '+i.revision+(loaded.has(i.sha256)?' (loaded)':' (load file to inspect)'),row.donor?.sha256===i.sha256)).join('')+'</select></label>'+
      '<div class="chip-bar"><button type="button" id="menuStudioLoad">Load donor ROM</button><button type="button" id="menuStudioAdopt" '+(d?'':'disabled')+'>Use detected layout / style</button><button type="button" id="menuStudioUse">Use loaded target</button><button type="button" id="menuStudioReference">Load reference image</button></div>'+
      '<input id="menuStudioRom" type="file" accept=".gba" hidden><input id="menuStudioRef" type="file" accept="image/*" hidden>'+
      '<details><summary>Donor catalogue · '+esc(MENU_FAMILIES[family])+'</summary><p class="hint-line">Observation is not native transfer certification. An unreached or unavailable menu has no fabricated template.</p>'+catalogueFamilies(family).map(i=>'<p><strong>'+esc(i.title)+'</strong> · '+esc(i.status.replaceAll('-',' '))+(i.style?'<br><small>'+esc(i.style)+'</small>':'')+'</p>').join('')+'</details>'+
      '<p class="studio-status '+(native?'ready':'needs-attention')+'" id="menuStudioStatus">'+(nativeMenu?'Native field menu position available: move the target’s real menu, retaining its own entries, width and behavior.':nativeParty?'Native '+paletteLabel+' available: adopt these '+banks+' palette banks without changing game data, Pokémon art or navigation.':nativeBattle?'Native battle panel available: the donor artwork and colours can be adopted without changing battle logic.':row.donor&&!d?'Donor file not loaded. Saved layout and palette are editable; reload the matching local ROM for native adoption.':d?.inspection.families[family]?.kind==='observed-windows'?'Detected donor window positions copied as a draft. Native graphic/layout transplantation is not certified.':'Design draft: no reviewed native transfer for this menu and target combination.')+'</p>'+
      '<div class="chip-bar"><button type="button" id="menuStudioMode" '+(!(d?.panel&&family==='battle')&&!(paletteFamily&&row.nativePalette)?'disabled':'')+'>'+ (actual||paletteView?'Show design layout':paletteFamily?'Show native palette':'Show actual donor panel')+'</button>'+(actual?'<select id="menuStudioView" aria-label="Battle panel view">'+['action','message','moves'].map(v=>opt(v,v,v===view)).join('')+'</select>':'')+(reference?'<button type="button" id="menuStudioRefToggle">'+(mode==='reference'?'Show layout overlay':'Show reference only')+'</button><button type="button" id="menuStudioRefClear">Clear reference</button>':'')+'</div>'+
      '<div class="menu-studio-preview"><canvas id="menuStudioCanvas" width="240" height="160" aria-label="Menu preview"></canvas></div>'+
      '<p class="hint-line">'+(mode==='reference'&&reference?'Unmodified, locally loaded native screenshot reference.':paletteView?'Real colour bank extracted from the donor ROM. Use design mode to draw windows and load a private screenshot reference.':actual?'Native donor panel pixels at the bottom. Upper scene and labels are illustrative only.':'Layout preview, not a native screenshot. Drag an element, adjust exact values below; a loaded reference stays local.')+'</p>'+
      (row.nativePalette&&family==='battle'?'<details open><summary>Native battle panel colours</summary><p class="hint-line">Two banks of 16 GBA colours. Change any colour; the target’s other menus and layout stay untouched.</p><div class="menu-studio-swatches">'+row.nativePalette.map((v,i)=>'<label>'+i+'<input type="color" data-menu-native-colour="'+i+'" value="'+v+'"></label>').join('')+'</div><button type="button" id="menuStudioApply" '+(native?'':'disabled')+'>Apply battle panel to ROM export</button><button type="button" id="menuStudioNativeReset" '+(targetInfo?'':'disabled')+'>Restore original battle panel</button></details>':'')+
      (row.nativePalette&&paletteFamily?'<details open><summary>Native '+esc(paletteLabel)+' colours</summary><p class="hint-line">'+banks+' banks of 16 colours. Select a bank to edit; palette only, not menu geometry, Pokémon pictures or logic.'+(family==='summary'?' Keep the stock red and blue text entries to retain the usual nature-stat convention.':'')+'</p><label>Palette bank<select id="menuStudioPartyBank">'+Array.from({length:banks},(_,i)=>opt(String(i),(family==='bag'?(i<2?'Male bank ':'Female bank ')+(i%2+1):'Bank '+(i+1)),i===partyBank)).join('')+'</select></label><div class="menu-studio-swatches">'+row.nativePalette.slice(partyBank*16,(partyBank+1)*16).map((v,i)=>'<label>'+(partyBank*16+i)+'<input type="color" data-menu-native-colour="'+(partyBank*16+i)+'" value="'+v+'"></label>').join('')+'</div><button type="button" id="menuStudioPartyApply" '+(nativeParty?'':'disabled')+'>Apply '+esc(paletteLabel)+' colours to ROM export</button><button type="button" id="menuStudioPartyReset" '+(targetInfo?'':'disabled')+'>Restore original '+esc(paletteLabel)+' colours</button></details>':'')+
      (nativeMenu?'<details open><summary>Native start menu position</summary><p class="hint-line">Use tile coordinates. The target keeps its own menu entries, width, height and vertical baseline to avoid the help footer. Only the reviewed horizontal window position is written.</p><div class="field-row"><label>Left tile<input type="number" id="menuStudioMenuLeft" min="'+targetLimits.left[0]+'" max="'+targetLimits.left[1]+'" value="'+Math.max(targetLimits.left[0],Math.min(targetLimits.left[1],Math.round(windowElement.x/8)))+'"></label><label>Top tile<input type="number" id="menuStudioMenuTop" min="'+targetLimits.top[0]+'" max="'+targetLimits.top[1]+'" value="'+Math.max(targetLimits.top[0],Math.min(targetLimits.top[1],Math.round(windowElement.y/8)))+'"></label></div><button type="button" id="menuStudioMenuApply">Apply native window position</button><button type="button" id="menuStudioMenuReset">Restore original window position</button></details>':'')+
      '<details open><summary>Design colours and elements</summary><div class="menu-studio-swatches">'+Object.entries(row.colours).map(([k,v])=>'<label>'+esc(k)+'<input type="color" data-menu-colour="'+k+'" value="'+v+'"></label>').join('')+'</div>'+
      '<label>Element<select id="menuStudioElement">'+row.elements.map((r,i)=>opt(String(i),r.kind+' · '+(r.text||r.id),r===e)).join('')+'</select></label>'+
      '<div class="field-row">'+[['x','X'],['y','Y'],['width','Width'],['height','Height'],['font','Font px'],['spacing','Spacing']].map(([k,n])=>'<label>'+n+'<input type="number" data-menu-field="'+k+'" value="'+e[k]+'" min="0" max="240"></label>').join('')+'</div>'+
      '<label>Type<select id="menuStudioKind">'+['window','text','icon'].map(k=>opt(k,k,e.kind===k)).join('')+'</select></label>'+
      '<label>Text / icon label<textarea id="menuStudioText" maxlength="160" rows="2">'+esc(e.text)+'</textarea></label>'+
      '<div class="field-row">'+['fill','stroke'].map(k=>'<label>'+k+'<select id="menuStudio-'+k+'">'+Object.keys(row.colours).map(v=>opt(v,v,e[k]===v)).join('')+'</select></label>').join('')+'</div>'+
      '<div class="chip-bar"><button type="button" id="menuStudioSet">Apply element</button><button type="button" id="menuStudioAdd">+ Element</button><button type="button" id="menuStudioDelete" '+(row.elements.length===1?'disabled':'')+'>Delete element</button></div></details>'+
      '<div class="chip-bar"><button type="button" id="menuStudioUndo" '+(undo.length?'':'disabled')+'>Undo</button><button type="button" id="menuStudioRedo" '+(redo.length?'':'disabled')+'>Redo</button><button type="button" id="menuStudioReset">Reset design</button><button type="button" id="menuStudioExport">Export layout pack</button><button type="button" id="menuStudioImport">Import layout pack</button></div>'+
      '<input id="menuStudioPack" type="file" accept=".json,application/json" hidden>'+
      '<div class="chip-bar"><button type="button" id="menuStudioDesigner">Full interface designer</button>'+(nativeLink&&typeof api[nativeLink[0]]==='function'?'<button type="button" id="menuStudioNativeEditor">'+nativeLink[1]+'</button>':'')+'</div>'+
      '<p class="hint-line">Layout pack exports all edited families independently; only source hashes, layout and colour parameters are included. Native panel art requires the matching locally supplied donor before applying. Applying replaces the target’s previous battle-panel art edits; Undo restores them.</p></div>',null,'Done');
    const canvas=$('#menuStudioCanvas'), ctx=canvas.getContext('2d');
    const paint=()=>{
      ctx.clearRect(0,0,240,160);ctx.fillStyle='#182331';ctx.fillRect(0,0,240,160);
      if(reference){ctx.drawImage(reference,0,0,240,160);if(mode==='reference')return;}
      if(actual){
        const image=ctx.getImageData(0,0,240,160);
        drawPanel(image.data,d.panel,{palette:row.nativePalette},view,112);
        ctx.putImageData(image,0,0);ctx.fillStyle='#ffffff';ctx.font='10px sans-serif';ctx.fillText('Native donor panel · '+view,8,18);
        return;
      }
      if(paletteView){
        ctx.fillStyle='#182331';ctx.fillRect(0,0,240,160);
        ctx.fillStyle='#ffffff';ctx.font='10px sans-serif';ctx.fillText('Native colours · bank '+(partyBank+1),8,14);
        row.nativePalette.slice(partyBank*16,(partyBank+1)*16).forEach((v,i)=>{
          const x=8+(i%8)*28,y=30+Math.floor(i/8)*55;
          ctx.fillStyle=v;ctx.fillRect(x,y,26,35);ctx.strokeStyle='#d0d0d0';ctx.strokeRect(x+.5,y+.5,25,34);
          ctx.fillStyle='#ffffff';ctx.font='9px sans-serif';ctx.fillText(String(partyBank*16+i),x+3,y+47);
        });
        return;
      }
      row.elements.forEach((r,i)=>{
        ctx.save();ctx.beginPath();ctx.rect(r.x,r.y,r.width,r.height);ctx.clip();
        if(r.kind==='window'||r.kind==='icon'){ctx.fillStyle=row.colours[r.fill];ctx.fillRect(r.x,r.y,r.width,r.height);ctx.strokeStyle=row.colours[r.stroke];ctx.strokeRect(r.x+.5,r.y+.5,r.width-1,r.height-1);}
        if(r.kind!=='window'){ctx.fillStyle=row.colours[r.kind==='icon'?'ink':r.fill];ctx.font=r.font+'px sans-serif';ctx.textBaseline='top';r.text.split('\n').forEach((line,n)=>ctx.fillText(line,r.x+1,r.y+n*(r.font+r.spacing),Math.max(1,r.width-2)));}
        ctx.restore();
        if(i===selected){ctx.strokeStyle='#ff7ba4';ctx.strokeRect(r.x+.5,r.y+.5,r.width-1,r.height-1);}
      });
    };
    paint();
    let drag=null;
    const point=event=>{const r=canvas.getBoundingClientRect();return {x:Math.round((event.clientX-r.left)*240/r.width),y:Math.round((event.clientY-r.top)*160/r.height)};};
    canvas.onpointerdown=event=>{
      if(actual||paletteView||mode==='reference')return;
      const p=point(event);const hits=row.elements.map((v,i)=>({v,i})).filter(({v})=>p.x>=v.x&&p.x<v.x+v.width&&p.y>=v.y&&p.y<v.y+v.height);
      if(!hits.length)return;
      selected=hits.at(-1).i;drag={p,element:row.elements[selected]};canvas.setPointerCapture?.(event.pointerId);
    };
    canvas.onpointerup=tryAction(event=>{
      if(!drag)return;const p=point(event),{element,start}= {element:drag.element,start:drag.p};drag=null;
      const dx=p.x-start.x,dy=p.y-start.y;
      if(dx||dy)changeRow(r=>{const v=r.elements[selected];v.x=Math.max(0,Math.min(240-v.width,element.x+dx));v.y=Math.max(0,Math.min(160-v.height,element.y+dy));});
      else render();
    });
    const on=(id,fn,type='onclick')=>{const node=$(id);if(node)node[type]=tryAction(fn);};
    on('#menuStudioFamily',event=>{family=event.target.value;selected=0;mode='design';render();},'onchange');
    on('#menuStudioDonor',event=>{
      const chosen=catalogue.find(i=>i.sha256===event.target.value), info=chosen&&loaded.get(chosen.sha256)?.inspection;
      const next=copy(pack);
      if(info)next.menus[family]=useMenuDonor(current(),info);
      else{next.menus[family]=copy(current());next.menus[family].donor=chosen?copy(chosen):null;next.menus[family].nativePalette=null;}
      selected=0;mode=info?.families?.battle&&family==='battle'?'panel':Object.hasOwn(PALETTE_SCREEN_LABELS,family)&&info?.families[family]?.palette?'party-palette':'design';commit(next);render();
    },'onchange');
    on('#menuStudioLoad',()=>$('#menuStudioRom').click());
    on('#menuStudioAdopt',()=>{const d=activeDonor();if(!d)return;const next=copy(pack);next.menus[family]=useMenuDonor(current(),d.inspection);selected=0;mode=family==='battle'&&d.panel?'panel':paletteFamily&&d.inspection.families[family]?.palette?'party-palette':'design';commit(next);render();});
    on('#menuStudioRom',async event=>{
      const file=event.target.files[0];if(!file||file.size>32*1024*1024)throw Error('Choose an uncompressed GBA ROM below 32 MiB.');
      const epoch=generation, selectedFamily=family, bytes=new Uint8Array(await file.arrayBuffer());
      const inspection=await inspectMenuDonor(bytes,file.name), panel=(await reviewedBattlePanel(bytes))?.panel;
      const fit=target?await battleTemplateCompatibility(target,bytes):null;
      if(epoch!==generation||family!==selectedFamily)return;
      // Keep at most one loaded raw donor (plus the current target). Previous
      // selections retain metadata; reload the matching file to apply again.
      loaded.clear();loaded.set(inspection.info.sha256,{bytes,inspection,panel,fit});
      const next=copy(pack),old=current();
      next.menus[family]=old.donor?.sha256===inspection.info.sha256&&old.elements.length?copy(old):useMenuDonor(old,inspection);
      if(next.menus[family].nativePalette===null&&['battle','party','summary','dex','bag'].includes(family)&&inspection.families[family]?.palette)next.menus[family].nativePalette=[...inspection.families[family].palette];
      selected=0;mode=family==='battle'&&panel?'panel':Object.hasOwn(PALETTE_SCREEN_LABELS,family)&&inspection.families[family]?.palette?'party-palette':'design';commit(next);render();
    },'onchange');
    on('#menuStudioUse',async ()=>{
      if(!target||!targetInfo)throw Error('Open your target ROM first.');
      const inspection=await inspectMenuDonor(target,targetInfo.name),panel=(await reviewedBattlePanel(target))?.panel,fit=await battleTemplateCompatibility(target,target);
      loaded.clear();loaded.set(inspection.info.sha256,{bytes:target,inspection,panel,fit});const next=copy(pack);next.menus[family]=useMenuDonor(current(),inspection);selected=0;mode=family==='battle'&&panel?'panel':Object.hasOwn(PALETTE_SCREEN_LABELS,family)&&inspection.families[family]?.palette?'party-palette':'design';commit(next);render();
    });
    on('#menuStudioReference',()=>$('#menuStudioRef').click());
    on('#menuStudioRef',async event=>{const file=event.target.files[0];if(file){const requested=family;const img=await loadScreenImage(await screenshotPNG(file));references.set(requested,img);mode='reference';render();}},'onchange');
    on('#menuStudioRefToggle',()=>{mode=mode==='reference'?'design':'reference';render();});
    on('#menuStudioRefClear',()=>{references.delete(family);mode='design';render();});
    on('#menuStudioMode',()=>{mode=actual||paletteView?'design':paletteFamily?'party-palette':'panel';render();});
    on('#menuStudioView',event=>{view=event.target.value;render();},'onchange');
    document.querySelectorAll('[data-menu-colour]').forEach(n=>n.onchange=tryAction(()=>changeRow(r=>r.colours[n.dataset.menuColour]=n.value)));
    document.querySelectorAll('[data-menu-native-colour]').forEach(n=>n.onchange=tryAction(()=>changeRow(r=>r.nativePalette[Number(n.dataset.menuNativeColour)]=n.value)));
    on('#menuStudioPartyBank',event=>{partyBank=Number(event.target.value);render();},'onchange');
    on('#menuStudioElement',event=>{selected=Number(event.target.value);mode='design';render();},'onchange');
    on('#menuStudioSet',()=>changeRow(r=>{
      const a=r.elements[selected];
      document.querySelectorAll('[data-menu-field]').forEach(n=>a[n.dataset.menuField]=Number(n.value));
      a.kind=$('#menuStudioKind').value;a.text=$('#menuStudioText').value;a.fill=$('#menuStudio-fill').value;a.stroke=$('#menuStudio-stroke').value;
    }));
    on('#menuStudioAdd',()=>changeRow(r=>{
      r.elements.push({id:'e-'+(globalThis.crypto?.randomUUID?.()||Date.now().toString(36)),kind:'text',x:20,y:20,width:100,height:14,text:'New text',fill:'ink',stroke:'border',font:10,spacing:2});
      selected=r.elements.length-1;
    }));
    on('#menuStudioDelete',()=>changeRow(r=>{r.elements.splice(selected,1);selected=Math.min(selected,r.elements.length-1);}));
    on('#menuStudioUndo',()=>step(undo,redo));on('#menuStudioRedo',()=>step(redo,undo));
    on('#menuStudioReset',()=>{const next=copy(pack);next.menus[family]=draftMenu(family);selected=0;mode='design';commit(next);render();});
    on('#menuStudioApply',async ()=>{
      const d=activeDonor(), currentRow=current();
      if(!target||!d||currentRow.family!=='battle')throw Error('Load a compatible battle panel donor and target.');
      const p=api.project(), epoch=generation, plan=await prepareNativeBattleTemplate(target,d.bytes,currentRow.nativePalette);
      if(epoch!==generation||p!==api.project()||plan.donorSha!==currentRow.donor.sha256||plan.sourceSha!==targetInfo.sha256)throw Error('The project or donor changed. Reopen Menu Studio.');
      const next=copy(pack);next.menus.battle=copy(currentRow);commit(next,{sourceSha:plan.sourceSha,writes:{battlePanel:plan.edit}});
      api.toast('Battle panel applied to this target’s playable ROM export.');render();
    });
    on('#menuStudioNativeReset',()=>{
      if(!targetInfo)return;
      commit(copy(pack),{sourceSha:targetInfo.sha256,writes:{battlePanel:null}});api.toast('Native battle panel restored to the original target.');render();
    });
    on('#menuStudioPartyApply',async ()=>{
      const d=activeDonor(), r=current(),p=api.project(),epoch=generation;
      if(!target||!d||!Object.hasOwn(PALETTE_SCREEN_LABELS,r.family))throw Error('Load a compatible menu palette donor and target.');
      const plan=r.family==='party'?await preparePartyPalette(target,d.bytes,r.nativePalette):await prepareScreenPalette(r.family,target,d.bytes,r.nativePalette);
      if(epoch!==generation||p!==api.project()||plan.donorSha!==r.donor.sha256||plan.sourceSha!==targetInfo.sha256)throw Error('The project or donor changed.');
      const next=copy(pack);next.menus[r.family]=copy(r);commit(next,{sourceSha:plan.sourceSha,writes:{[r.family+'Palette']:plan.edit}});api.toast('Native menu colours applied to the ROM export.');render();
    });
    on('#menuStudioPartyReset',()=>{if(targetInfo){commit(copy(pack),{sourceSha:targetInfo.sha256,writes:{[family+'Palette']:null}});api.toast('Native menu colours restored.');render();}});
    on('#menuStudioMenuApply',async ()=>{
      const d=activeDonor(),r=current(),p=api.project(),epoch=generation,left=Number($('#menuStudioMenuLeft').value),top=Number($('#menuStudioMenuTop').value);
      if(!target||!d)throw Error('Load a compatible field menu donor.');
      const plan=await prepareStartMenuPosition(target,d.bytes,r,left,top);
      if(epoch!==generation||p!==api.project()||plan.donorSha!==r.donor.sha256||plan.sourceSha!==targetInfo.sha256)throw Error('The project or donor changed.');
      const next=copy(pack);next.menus.menu=moveStartMenuDraft(r,left,top);
      const saved=copy(editsFor(p,plan.sourceSha)?.startMenu??{});if(plan.window)saved.window=plan.window;else delete saved.window;
      commit(next,{sourceSha:plan.sourceSha,writes:{startMenu:saved}});api.toast('Native start menu window position applied.');mode='design';render();
    });
    on('#menuStudioMenuReset',()=>{
      if(!targetInfo)return;const saved=copy(editsFor(api.project(),targetInfo.sha256)?.startMenu??{});delete saved.window;
      const next=copy(pack),w=targetInspection.families.menu.windows.main;next.menus.menu=moveStartMenuDraft(current(),w.left,w.top);
      commit(next,{sourceSha:targetInfo.sha256,writes:{startMenu:saved}});api.toast('Original menu window position restored.');render();
    });
    on('#menuStudioExport',()=>api.save(new Blob([JSON.stringify(validateMenuStudio(pack),null,2)],{type:'application/json'}),'Pokebacon-menu-layouts.json'));
    on('#menuStudioImport',()=>$('#menuStudioPack').click());
    on('#menuStudioPack',async event=>{
      const f=event.target.files[0];if(!f||f.size>1e6)throw Error('Choose a Menu Studio JSON pack below 1 MB.');
      const incoming=validateMenuStudio(JSON.parse(await f.text()));const next=copy(pack);
      for(const [k,v] of Object.entries(incoming.menus))next.menus[k]=copy(v);
      // A metadata pack never writes a ROM by itself.
      selected=0;mode='design';commit(next);render();
    },'onchange');
    on('#menuStudioDesigner',()=>openDesigner());
    on('#menuStudioNativeEditor',()=>api[nativeLink[0]]());
  }
  async function open(){
    generation++;const epoch=generation;
    target=api.session?.()?.reader?.bytes||null;
    targetInspection=target?await inspectMenuDonor(target,api.session().reader.filename):null;targetInfo=targetInspection?.info??null;
    if(epoch!==generation)return;
    pack=copy(menuStudioFor(api.project()));selected=0;partyBank=1;undo=[];redo=[];references.clear();mode='design';loaded.clear();
    if(Object.keys(pack.menus).length&&!pack.menus[family])family=Object.keys(pack.menus)[0];
    render(true);
  }
  return {open};
}
