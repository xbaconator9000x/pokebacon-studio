import {COMMUNITY_MUGSHOT_COLLECTIONS,communityMugshotReference,searchCommunityMugshots,creditStatusLabel,makeMugshotTemplateCredit,mugshotTemplateCreditText,inspectCommunityMugshotPixels} from './community-mugshot-model.js';

const link=(url,label,esc)=>{
 if(typeof url!=='string')return '';
 const u=new URL(url);if(u.protocol!=='https:'||!['www.pokecommunity.com','i.imgur.com'].includes(u.hostname))throw Error('Unreviewed community source address.');
 return '<a href="'+esc(url)+'" '+(globalThis.NativeBridge?'':'target="_blank" ')+'rel="noopener noreferrer">'+esc(label)+'</a>';
};
export function openCommunityMugshotPicker(api,{readPNG,previewImport,commitImport,back,expression}){
 const esc=api.esc,$=id=>document.getElementById(id);
 const collections=COMMUNITY_MUGSHOT_COLLECTIONS.map(c=>'<p><b>'+esc(c.label)+'</b><br>'+esc(c.credit)+'<br>'+esc(c.permission)+'<br>'+esc(c.availability)+'<br>'+link(c.sourceUrl,'Open source collection',esc)+'</p>').join('');
 let selected=null,rgba=null,result=null;
 api.modal('Community mugshot references',
 '<p class="callout">These are source references, not prepacked artwork. No images are downloaded or stored by Studio. The source image links were located but their availability, pixels and individual artists have not all been verified. Check the source and use a local PNG you have permission to use.</p>'+
 '<label>Find a character or credited contributor<input id="communityMugshotSearch" type="search" placeholder="Search 96 named references"></label>'+
 '<div class="field-row"><label>Generation<select id="communityMugshotGeneration"><option value="">All</option>'+[1,2,3,4,5,6].map(n=>'<option>'+n+'</option>').join('')+'</select></label><label>Reference type<select id="communityMugshotKind"><option value="all">All references</option><option value="image">Image link</option><option value="credit">Credit only</option></select></label></div>'+
 '<p id="communityMugshotCount" class="hint-line" role="status"></p><label>Named source<select id="communityMugshotChoice"></select></label><div id="communityMugshotSource"></div>'+
 '<label>Local 64 × 64 PNG for '+esc(expression)+'<input id="communityMugshotFile" type="file" accept="image/png,.png"></label>'+
 '<label>Background colour<select id="communityMugshotBackground"><option value="">Keep the existing transparency / opaque pixels</option></select></label><p id="communityMugshotStatus" role="status">Choose your local PNG.</p>'+
 '<label class="confirmation"><input id="communityMugshotPermission" type="checkbox"> I have checked the local file against this source and have permission for my intended use.</label>'+
 '<p class="hint-line">Import replaces this expression and its layers, not the other expressions. Existing palette colours used by other expressions and their layers remain unchanged. Source credit stays attached to this expression when you edit it.</p>'+
 '<details><summary>Additional source collections (unidentified portraits)</summary>'+collections+'<p>Anonymous images are not assigned to a named character or counted as additional templates.</p></details>'+
 '<button type="button" id="communityMugshotBack">Back to sprite</button>',
 ()=>{if(!selected||!rgba||!result)throw Error('Choose a named source and a valid local mugshot PNG first.');if(!$('communityMugshotPermission').checked)throw Error('Confirm the local file and source permission before importing.');commitImport(result,makeMugshotTemplateCredit(selected.id));return false;},'Import local PNG');
 function resetFile(){rgba=result=null;$('communityMugshotFile').value='';$('communityMugshotPermission').checked=false;$('communityMugshotBackground').innerHTML='<option value="">Keep the existing transparency / opaque pixels</option>';$('communityMugshotStatus').textContent='Choose your local PNG.';}
 function details(id){
  const next=communityMugshotReference(id);if(next?.id!==selected?.id)resetFile();selected=next;
  if(!selected){$('communityMugshotSource').textContent='No matching named reference.';return;}
  const r=selected,links=[link(r.sourceUrl,'Open source post',esc),r.contributionUrl!==r.sourceUrl?link(r.contributionUrl,'Contributor post',esc):'',link(r.originalImageUrl,'Open original image reference',esc)].filter(Boolean);
  $('communityMugshotSource').innerHTML='<div class="callout"><b>'+esc(r.name)+'</b><p>'+esc(creditStatusLabel(r))+'</p><p><b>Source credit:</b> '+esc(r.credit)+'</p><p>'+esc(r.permission)+'</p><p>'+esc(r.availability)+'</p>'+(r.notes?'<p>'+esc(r.notes)+'</p>':'')+'<p>'+links.join(' · ')+'</p><label>Attribution (copy or share)<textarea id="communityMugshotCreditText" rows="4" readonly>'+esc(mugshotTemplateCreditText(makeMugshotTemplateCredit(r.id)))+'</textarea></label><button type="button" id="communityMugshotCopy">Copy source credit</button></div>';
  $('communityMugshotCopy').onclick=async()=>{const field=$('communityMugshotCreditText');try{await navigator.clipboard.writeText(field.value);api.toast('Source credit copied.');}catch{field.focus();field.select();api.toast('Select and copy the source credit.');}};
 }
 function filter(){const rows=searchCommunityMugshots($('communityMugshotSearch').value,$('communityMugshotGeneration').value,$('communityMugshotKind').value),id=rows.some(r=>r.id===selected?.id)?selected.id:rows[0]?.id||'';
  $('communityMugshotCount').textContent=rows.length+' matching named references';$('communityMugshotChoice').innerHTML=rows.map(r=>'<option value="'+esc(r.id)+'">'+esc(r.name+' · Gen '+r.generation+(r.originalImageUrl?'':' · credit only'))+'</option>').join('');$('communityMugshotChoice').value=id;details(id);
 }
 function preview(){result=null;if(!rgba)return;try{result=previewImport(rgba,$('communityMugshotBackground').value);$('communityMugshotStatus').textContent=result.opaqueColours+' opaque source colours → '+result.gbaColours+' GBA colours · '+result.transparent+' transparent pixels. '+(result.opaqueColours!==result.gbaColours?'Distinct source colours merge when converted to BGR555. Review before importing.':'Other expression colours keep their existing indices.');}catch(e){$('communityMugshotStatus').textContent=e.message;}}
 $('communityMugshotSearch').oninput=filter;$('communityMugshotGeneration').onchange=$('communityMugshotKind').onchange=filter;$('communityMugshotChoice').onchange=()=>details($('communityMugshotChoice').value);
 $('communityMugshotFile').onchange=async e=>{rgba=result=null;const file=e.target.files?.[0],id=selected?.id;if(!file)return;try{const data=await readPNG(file);if(selected?.id!==id)return;const info=inspectCommunityMugshotPixels(data);rgba=data;$('communityMugshotBackground').innerHTML='<option value="">Keep the existing transparency / opaque pixels</option>'+info.colours.map(c=>'<option value="'+esc(c.colour)+'">'+esc(c.colour+' · '+c.count+' pixels')+'</option>').join('');preview();}catch(error){if($('communityMugshotStatus'))$('communityMugshotStatus').textContent=error.message;}};
 $('communityMugshotBackground').onchange=preview;$('communityMugshotBack').onclick=back;filter();
}
