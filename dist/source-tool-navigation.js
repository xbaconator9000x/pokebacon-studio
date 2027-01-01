// One chooser for existing source tools. Availability still comes from sourceWorkshop.
const GROUPS=[
 ['Gameplay & rules',[
  ['features','Engine features','Enable and configure supported game mechanics'],
  ['moves','Move effects','Conditions, effects and move behavior'],
  ['newMove','New move','Create a reviewed native source move'],
  ['abilities','Ability rules','Configure native conditions and effects'],
  ['heldForms','Held-item forms','Form and type rules linked to held items']]],
 ['Pokémon & artwork',[
  ['species','Import Pokémon','Review and install portable species designs'],
  ['evolutions','Evolution rules','Edit supported species evolution methods and targets'],
  ['cries','Pokémon cries','Replace a native cry WAV with shared form confirmation'],
  ['sprites','Sprites','Source artwork and palettes'],
  ['music','Music','Replace supported source music']]],
 ['Maps & encounters',[
  ['maps','Source maps','Edit source maps, tiles, events and connections'],
  ['sourceTradeHouse','Relocate trade house','Move existing trade actors to a new native doorway in both eras'],
  ['sourceGifts','Gift Pokémon events','Place a native gift with requirements and post-gift rare encounters'],
  ['sourceMarts','PokéMart stock','Edit what a shop clerk sells and shared badge stock'],
  ['sourceTrainerPlacement','Trainer workshop','Create and place a new native trainer in one editable record'],
  ['sourceTrainerTeams','Trainer teams','Inspect and edit existing reviewed native trainer parties'],
  ['trainerArtwork','Trainer battle artwork','Import a unique opponent front or a battle partner back sheet'],
 ['nativeRematches','Native rematches','Choose distinct native rematch stages and badge requirements'],
  ['mapAdditions','Map event additions','Add paired doors, roaming Pokémon and NPC movement'],
  ['sourceDialogue','Source dialogue','Edit native map dialogue and preview text boxes'],
  ['sourceMovements','Source movements','Edit reviewed native actor movement sequences'],
  ['sourceCatch','Catching demonstration','Configure a reviewed scripted trainer capture scene'],
  ['sourceYellowLab','Lab arrival & starter','Stage and author the single-ball starter and first rival scene'],
  ['sourcePairedBattle','Scripted pair battle','Create a reviewed two-actor native trainer encounter'],
  ['sourceYellowParcel','Viridian parcel & Pokégear','Author the native Elm parcel handoff, phone and departure'],
  ['sourceNeighbour','Neighbour house','Add an independent house for the unchosen Kanto hero'],
  ['sourceWild','Encounters','Choose map, method, species, levels and percentages'],
  ['sourcePalettes','Tileset palettes','Edit or import source tileset colors'],
  ['sourceMetatiles','Tileset metatiles','Edit metatile layout and behavior']]],
 ['Review & export',[
  ['build','Review & build','Review changes and export the source ZIP'],
  ['rom','Build ROM here','Compile the supported attached source']]],
 ['Advanced & imports',[
  ['sourceZip','Import source ZIP','Attach or replace an original source archive'],
  ['sourceFolder','Import source folder','Attach or replace an original source folder'],
  ['sourceBinary','Open / edit a GBA ROM','Use the existing native ROM tools'],
  ['sourceExpanded','Create expanded FireRed ROM','Reviewed engine installation'],
  ['sourceHexWorkspace','ROM hex & typed tables','Advanced binary data and HMA tools']]]
];
const searchText=s=>String(s).normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
export function sourceToolGroups(tabs,more,search=''){
 const allowed=new Map([...tabs.map(([id,label])=>[id,{label,tab:true}]),...more.map(([id,label])=>[id,{label,tab:false}])]),q=searchText(search).trim();
 return GROUPS.map(([title,items])=>({title,items:items.filter(([id,label,description])=>allowed.has(id)&&(!q||searchText(title+' '+label+' '+allowed.get(id).label+' '+description).includes(q))).map(([id,label,description])=>({id,label,description,tab:allowed.get(id).tab}))})).filter(g=>g.items.length);
}
export function sourceToolPickerMarkup({tabs,more,current,esc}){
 return sourceToolGroups(tabs,more).map(g=>`<section class="source-tool-group"><h3>${esc(g.title)}</h3><div class="source-tool-list">${g.items.map(r=>`<button type="button" ${r.tab?'data-source-tab="'+esc(r.id)+'"':'id="'+esc(r.id)+'"'} data-source-tool="${esc(r.id)}" ${r.id===current?'aria-current="page" class="active"':''}><span><b>${esc(r.label)}</b><small>${esc(r.description)}</small></span><span aria-hidden="true">${r.id===current?'✓':'›'}</span></button>`).join('')}</div></section>`).join('');
}
export function filterSourceTools(picker,tabs,more,query){
 const visible=new Set(sourceToolGroups(tabs,more,query).flatMap(g=>g.items.map(r=>r.id)));
 for(const row of picker.querySelectorAll('[data-source-tool]'))row.hidden=!visible.has(row.dataset.sourceTool);
 for(const group of picker.querySelectorAll('.source-tool-group'))group.hidden=![...group.querySelectorAll('[data-source-tool]')].some(r=>!r.hidden);
 const empty=picker.querySelector('#sourceToolsEmpty');if(empty)empty.hidden=visible.size>0;return visible.size;
}
