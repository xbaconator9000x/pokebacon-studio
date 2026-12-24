import {crc32} from './zip.js';
import {sourceText,sourceBytes} from './source-archive.js';

const path='src/data/pokemon/form_change_tables.h';
const reviewed=[
 [path,85160,0xf21cfd07],
 ['src/data/pokemon/species_info/gen_4_families.h',287478,0x247c7ca8],
 ['src/pokemon.c',238018,0x44dfeca1],
 ['src/party_menu.c',285984,0xee621eaf],
 ['include/constants/items.h',30655,0x1fc9b76f],
 ['src/data/items.h',506153,0xdd613cd2],
 ['src/data/graphics/items.h',147813,0x3c2c2f81],
 ['include/graphics.h',153965,0xbf75f0f4],
];
export const HELD_FORM_PAIRS=Object.freeze([
 Object.freeze({id:'dialga',base:'Dialga',target:'Origin Forme Dialga',species:'SPECIES_DIALGA_ORIGIN',defaultItem:'ITEM_ADAMANT_CRYSTAL',defaultName:'Adamant Crystal'}),
 Object.freeze({id:'palkia',base:'Palkia',target:'Origin Forme Palkia',species:'SPECIES_PALKIA_ORIGIN',defaultItem:'ITEM_LUSTROUS_GLOBE',defaultName:'Lustrous Globe'})
]);
export const HELD_FORM_ITEMS=Object.freeze({ITEM_LEFTOVERS:'Leftovers',ITEM_ORAN_BERRY:'Oran Berry',ITEM_SITRUS_BERRY:'Sitrus Berry',ITEM_PB_SNAG:'Snag (new item)'});
export function heldFormSourceSupported(files,engine){
 return engine==='pokeemerald'&&reviewed.every(([file,size,crc])=>{
  const b=files?.get(file);return b?.length===size&&crc32(b)===crc;
 });
}
export function validateHeldForms(settings){
 const list=settings.heldForms;
 if(list===undefined)return;
 if(!Array.isArray(list)||list.length>HELD_FORM_PAIRS.length)throw Error('Invalid held-item form rules.');
 const used=new Set();
 for(const r of list){
  if(!r||Object.keys(r).length!==2||!HELD_FORM_PAIRS.some(p=>p.id===r.pair)||
      !Object.hasOwn(HELD_FORM_ITEMS,r.item)||used.has(r.pair))throw Error('Invalid held-item form rule.');
  used.add(r.pair);
 }
}
export function applyHeldForms(original,files,settings){
 validateHeldForms(settings);
 if(!settings.heldForms?.length)return files;
 if(!heldFormSourceSupported(original,settings.engine))throw Error('Held-item forms require the reviewed Emerald Expansion 1.17.2 source.');
 const input=sourceText(files.get(path));
 if(input!==sourceText(original.get(path)))throw Error('Another edit changed the held-item form table.');
 let output=input;
 for(const rule of settings.heldForms){
  const pair=HELD_FORM_PAIRS.find(p=>p.id===rule.pair);
  const row='{FORM_CHANGE_ITEM_HOLD, '+pair.species+', ';
  const old=row+pair.defaultItem+'}';
  if(input.indexOf(old)<0||input.indexOf(old)!==input.lastIndexOf(old))throw Error('Reviewed held-item form entry not found.');
  output=output.replace(old,row+rule.item+'}');
 }
 const next=new Map(files);next.set(path,sourceBytes(output));
 if(settings.heldForms.some(r=>r.item==='ITEM_PB_SNAG'))installSnag(original,next);
 return next;
}

// Approved Gondara bag icon; this adds an item only, not the Olliwat species.
const snagPng='iVBORw0KGgoAAAANSUhEUgAAABgAAAAYBAMAAAASWSDLAAAAMFBMVEW0tLQxMTFiMSmLQTG0WjnVe0r2pGL/xYN7QTEAAAAAAAAAAAAAAAAAAAAAAAAAAACPWwiSAAAAAXRSTlMAQObYZgAAAIdJREFUeJyV0DEOwjAMheHfCcw4wIxU1B1aZs7OEXoCKBcApwegYQgkI8Lbp2c9yYb/RgK4L7TXAvFdU5NmqmuqVLhgBSJDGkuye8WS6JZb/ED8qi8F2mEGC0DUa1qSsT60Fh+5IOzvl5RGwCFtd0zxGXNBMjefBwBBTmpcYwabGatH6u8/vAEXyiN4+y1fMwAAAABJRU5ErkJggg==';
const snagPalette='JASC-PAL\n0100\n16\n180 180 180\n49 49 49\n98 49 41\n139 65 49\n180 90 57\n213 123 74\n246 164 98\n255 197 131\n123 65 49\n0 0 0\n0 0 0\n0 0 0\n0 0 0\n0 0 0\n0 0 0\n0 0 0\n';
// Reuse the approved item for a reviewed portable custom form. This verifies
// the same exact source identity and refuses collisions with existing edits.
export function installReviewedSnag(original,files,engine){
 if(!heldFormSourceSupported(original,engine))throw Error('Snag requires the reviewed Emerald Expansion 1.17.2 source.');
 const next=new Map(files);installSnag(original,next);return next;
}
function installSnag(original,next){
 const pic='graphics/items/icons/pb_snag.png',pal='graphics/items/icon_palettes/pb_snag.pal';
 if(next.has(pic)||next.has(pal))throw Error('Snag artwork paths already exist.');
 const edit=(p,old,replacement)=>{
  const text=sourceText(next.get(p));
  if(text!==sourceText(original.get(p))||!text.includes(old)||text.indexOf(old)!==text.lastIndexOf(old))
   throw Error('Cannot safely append Snag to '+p);
  next.set(p,sourceBytes(text.replace(old,replacement)));
 };
 edit('include/constants/items.h','    ITEMS_COUNT,','    ITEM_PB_SNAG,\n    ITEMS_COUNT,');
 edit('include/graphics.h','extern const u32 gItemIcon_AdamantCrystal[];',
  'extern const u32 gItemIcon_PbSnag[];\nextern const u16 gItemIconPalette_PbSnag[];\nextern const u32 gItemIcon_AdamantCrystal[];');
 edit('src/data/graphics/items.h','const u32 gItemIcon_AdamantCrystal[]',`const u32 gItemIcon_PbSnag[] = INCGFX_U32("${pic}", ".4bpp.smol");
const u16 gItemIconPalette_PbSnag[] = INCGFX_U16("${pal}", ".gbapal");
const u32 gItemIcon_AdamantCrystal[]`);
 edit('src/data/items.h','    [ITEM_POKESHI_DOLL] =',`    [ITEM_PB_SNAG] =
    {
        .name = ITEM_NAME("Snag"),
        .description = COMPOUND_STRING("A grilled snag.\\nGive it to a Pokémon\\nto hold."),
        .pocket = POCKET_ITEMS,
        .sortType = ITEM_TYPE_EVOLUTION_ITEM,
        .type = ITEM_USE_BAG_MENU,
        .fieldUseFunc = ItemUseOutOfBattle_CannotUse,
        .iconPic = gItemIcon_PbSnag,
        .iconPalette = gItemIconPalette_PbSnag,
    },
    [ITEM_POKESHI_DOLL] =`);
 next.set(pic,Uint8Array.from(atob(snagPng),c=>c.charCodeAt(0)));
 next.set(pal,sourceBytes(snagPalette.replace(/\n/g,'\r\n')));
}
