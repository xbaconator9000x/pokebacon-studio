// Source-backed trainer presets. These identifiers are taken from existing
// Kanto trainer records and their map objects in the reviewed Yellow source.
// No sprite pixels are bundled; both previews are read from the attached source.
const row=(className,pic,music,gfx,front,overworld,legacy=false)=>Object.freeze({className,pic,music,gfx:'OBJ_EVENT_GFX_'+gfx,frontArt:'graphics/trainers/front_pics/'+front+'.png',overworldArt:'graphics/object_events/pics/people/'+overworld+'.png',legacy});
export const TRAINER_CLASS_CHOICES=Object.freeze({
 Hiker:row('Hiker Frlg','Hiker Frlg','Hiker','HIKER_FRLG','hiker_frlg','hiker_frlg',true),
 Gambler:row('Gamer Frlg','Gamer Frlg','Male','OLD_MAN_1','gamer_frlg','old_man_1',true),
 'Super Nerd':row('Super Nerd Frlg','Super Nerd Frlg','Suspicious','SUPER_NERD','super_nerd_frlg','super_nerd',true),
 Youngster:row('Youngster Frlg','Youngster Frlg','Male','YOUNGSTER_FRLG','youngster_frlg','youngster_frlg',true),
 Pokemaniac:row('Pokemaniac Frlg','Pokemaniac Frlg','Suspicious','SUPER_NERD','pokemaniac_frlg','super_nerd'),
 Lass:row('Lass Frlg','Lass Frlg','Female','LASS_FRLG','lass_frlg','lass_frlg'),
 'Bug Catcher':row('Bug Catcher Frlg','Bug Catcher Frlg','Male','BUG_CATCHER_FRLG','bug_catcher_frlg','bug_catcher_frlg'),
 Camper:row('Camper Frlg','Camper Frlg','Male','CAMPER_FRLG','camper_frlg','camper_frlg'),
 Picnicker:row('Picnicker Frlg','Picnicker Frlg','Girl','PICNICKER_FRLG','picnicker_frlg','picnicker_frlg'),
 Sailor:row('Sailor Frlg','Sailor Frlg','Male','SAILOR_FRLG','sailor_frlg','sailor_frlg'),
 Beauty:row('Beauty Frlg','Beauty Frlg','Female','BEAUTY_FRLG','beauty_frlg','beauty_frlg'),
 Fisherman:row('Fisherman Frlg','Fisherman Frlg','Hiker','FISHER','fisherman_frlg','fisher'),
 'Black Belt':row('Black Belt Frlg','Black Belt Frlg','Intense','BLACKBELT','black_belt_frlg','blackbelt'),
 Gentleman:row('Gentleman Frlg','Gentleman Frlg','Rich','GENTLEMAN_FRLG','gentleman_frlg','gentleman_frlg'),
 Scientist:row('Scientist Frlg','Scientist Frlg','Suspicious','SCIENTIST','scientist_frlg','scientist'),
 Channeler:row('Channeler Frlg','Channeler Frlg','Suspicious','CHANNELER','channeler_frlg','channeler'),
 Burglar:row('Burglar Frlg','Burglar Frlg','Suspicious','SUPER_NERD','burglar_frlg','super_nerd'),
 Twins:row('Twins Frlg','Twins Frlg','Twins','TWIN','twins_frlg','twin'),
 'Ruin Maniac':row('Ruin Maniac Frlg','Ruin Maniac Frlg','Hiker','HIKER_FRLG','ruin_maniac_frlg','hiker_frlg')
});
const token=s=>s.toUpperCase().replaceAll(' ','_');
const text=(files,p)=>new TextDecoder().decode(files.get(p)||new Uint8Array());
export function sourceTrainerPresetAvailable(files,name){
 if(!Object.hasOwn(TRAINER_CLASS_CHOICES,name))return false;
 const p=TRAINER_CLASS_CHOICES[name];if(p.legacy)return true;
 const t=text(files,'include/constants/trainers.h'),ow=text(files,'include/constants/event_objects.h');
 const has=(s,k)=>new RegExp('\\b'+k+'\\b').test(s);
 if(!files.has(p.frontArt)||!files.has(p.overworldArt)||!has(t,'TRAINER_CLASS_'+token(p.className))||!has(t,'TRAINER_PIC_FRONT_'+token(p.pic))||!has(t,'TRAINER_ENCOUNTER_MUSIC_'+token(p.music))||!has(ow,p.gfx))return false;
 return text(files,'src/data/trainers_pikayellow.party').split(/^=== /m).some(block=>{const lines=block.split(/\r?\n/);return ['Class: '+p.className,'Pic: '+p.pic,'Music: '+p.music,'Gender: Male'].every(x=>lines.includes(x));});
}
export const trainerPresetLabel=name=>name==='Pokemaniac'?'Pokémaniac':name==='Gambler'?'Gambler (native Gamer)':name;
