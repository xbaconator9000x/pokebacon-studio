// Workspace home screen: shown on launch and from the brand mark.
export const HOME_GROUPS=[
 ['World',[['map','Map editor','Tiles, events, connections','maps','#c8f169'],['story','Story','Beats, scenes, prerequisites','story','#b9a6f0']]],
 ['Workshops',[['creatures','Pokémon Workshop','Species, artwork, stats and evolution','creature','#f2b35c'],['npcworkshop','NPC Workshop','Characters, trainer teams and scenes','wand','#8ab4ff'],['tileworkshop','Tile Workshop','Tiles, props, palettes and frames','maps','#6ee7d0'],['sprites','Sprite Workshop','Draw, import and edit artwork','creature','#e9b08f'],['titleworkshop','Title Workshop','Title layers, timing and opening movie','screen','#f4cf73']]],
 ['Pokémon & items',[['game','Game data','Trainers, moves and items','data','#c8f169'],['encounters','Encounters','Choose a route, Pokémon and encounter odds','creature','#9ed5a1']]],
 ['Rules & interface',[['authoring','Game maker','Scenes, NPCs, items, music','wand','#8ab4ff'],['interface','Interface designer','Bag, menus, battle UI','screen','#6ee7d0'],['bagart','Bag','Screen and pocket pictures','bag','#e9b08f'],['source','Engine & source','Decomp, switches, source art','code','#bdbdc9']]],
 ['Test & ship',[['play','Playtest','Run your edited GBA game','play','#e98f8f']]]
];
const plural=(n,word)=>n+' '+word+(n===1?'':'s');
export const editLine=n=>n?plural(n,'edit')+' to undo this session':'Nothing edited this session';

export function homeMarkup({esc,project,mapName,current='map',edits=0,rom='',notice=''}){
 const maps=project.maps.length;
 const card=([id,title,description,svg,colour])=>`<button type="button" data-workspace="${id}" class="home-card${current===id?' active':''}" style="--c:${colour}"><span class="home-card-top"><i><svg aria-hidden="true"><use href="#i-${svg}"/></svg></i>${id==='map'?`<em>${plural(maps,'map')}</em>`:''}</span><b>${title}</b><small>${description}</small></button>`;
 return `<div id="home" class="home" tabindex="-1" autofocus>${notice?`<p class="home-notice" role="status">${esc(notice)}</p>`:''}
<section class="home-project" aria-label="Current project"><div class="home-project-row"><div class="home-project-name"><small>Project</small><b>${esc(project.name)}</b><span>${editLine(edits)}</span></div><button type="button" id="homeExport" class="primary">Export</button></div><button type="button" id="homeResume" class="home-resume"><span>Continue <b>${esc(mapName)}</b></span><span aria-hidden="true">›</span></button></section>
<div class="home-actions"><button type="button" id="homeOpenROM">${rom?'Browse ROM maps':'Open GBA ROM'}</button><button type="button" id="homeNewProject">New project</button><button type="button" id="homeImport">Restore backup</button></div>
<div id="homeContext" class="home-context" aria-label="What this project is working with"><p class="home-rom">${rom?'ROM open: '+esc(rom):'No ROM open. Your original file is never changed.'}</p></div>
<div class="home-groups">${HOME_GROUPS.map(([group,items])=>`<section><h3 class="hub-group">${group}</h3><div class="home-grid">${items.map(card).join('')}</div></section>`).join('')}</div>
<section id="homeRecent" hidden><h3 class="hub-group">Other recent projects</h3><div class="home-list"></div></section>
<div class="home-links"><button type="button" id="workspaceProjects">Projects &amp; backups</button><button type="button" id="workspaceAppearance">Appearance</button><button type="button" id="workspaceNotes">Map notes</button><button type="button" id="workspaceReference">Trace reference</button></div></div>`;
}

export function recentProjects(all,currentId,limit=3){
 return all.filter(p=>p.id!==currentId).sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt))).slice(0,limit);
}
