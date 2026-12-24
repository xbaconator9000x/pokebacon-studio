// Exact reviewed EE 1.17.2 allocator for project-created, hold-only items.
// Native items keep their numeric IDs. New custom slots are deterministic for
// the exact selected ref set; changing that set is not an existing-save promise.
import {sourceBytes,sourceText} from './source-archive.js';
import {spritePNG} from './source-assets.js';
import {mergeLayers,spriteViewPalette} from './sprite-workbench.js';
import {heldFormSourceSupported,installReviewedSnag} from './source-held-form.js';

export const HELD_CUSTOM_ITEM_LIMIT=4;
const itemPaths=['include/constants/items.h','include/graphics.h','src/data/graphics/items.h','src/data/items.h'];
const snagPaths=['graphics/items/icons/pb_snag.png','graphics/items/icon_palettes/pb_snag.pal'];
const safeRef=/^item:[A-Za-z0-9:_-]{1,100}$/;
const check=(ok,message)=>{if(!ok)throw Error(message);};
const equal=(a,b)=>a instanceof Uint8Array&&b instanceof Uint8Array&&a.length===b.length&&a.every((x,i)=>x===b[i]);
const indices=p=>Array.isArray(p)&&p.length===576&&p.every(n=>Number.isInteger(n)&&n>=0&&n<=15);
const samePixels=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const safeText=/^[A-Za-z0-9éÉ .,'!?&+-]+$/u;

// Item maker's ordinary saved layered drawing is valid when its merged pixels
// are the current group frame. Trace-reference images are never exported.
export function validateHeldRuleItem(project,ref){
 check(typeof ref==='string'&&safeRef.test(ref),'Invalid stable held-item reference.');
 const id=ref.slice(5),items=(project.authoring?.items||[]).filter(i=>i.id===id);
 check(items.length===1,'Missing or ambiguous project-created held item: '+ref);
 const item=items[0],prefix=(item.name||ref)+': ';
 check(item.enabled!==false&&item.install==='new','Project held items must be enabled, new item designs (not replacements).');
 check(item.slot==null&&!item.expand,prefix+'Remove the binary ROM allocation; source build allocates its own item ID.');
 check((item.pocket==null||item.pocket===1)&&!item.recipe&&!item.holdSourceId&&(item.holdParam==null||item.holdParam===0),prefix+'Only ordinary Items-pocket hold-only designs are supported; remove use recipes and held-effect templates.');
 check(typeof item.name==='string'&&item.name===item.name.trim()&&item.name.length>=1&&item.name.length<=13&&safeText.test(item.name),prefix+'Use 1–13 safe native name characters.');
 const price=item.price??0;
 check(Number.isInteger(price)&&price>=0&&price<=65535,prefix+'Shop price must be a whole number from 0 to 65535.');
 const description=item.description??'';
 check(typeof description==='string',prefix+'Description must be text.');
 const lines=description?description.replaceAll('\r\n','\n').split('\n'):['A held item.','Give it to a Pokemon','to hold.'];
 check(lines.length<=3&&lines.every(s=>s.length<=20&&(s===''||safeText.test(s))),prefix+'Use up to three description lines, each at most 20 native characters.');
 const groups=(project.spriteStudio?.groups||[]).filter(g=>g.id===item.spriteGroupId);
 check(groups.length===1,prefix+'Create and save a 24 × 24 item icon.');
 const group=groups[0],view=group.views?.item;
 check(group.kind==='item'&&view?.width===24&&view.height===24&&Array.isArray(view.frames)&&view.frames.length===1&&indices(view.frames[0])&&view.frames[0].some(n=>n!==0),prefix+'Complete a single nonblank 24 × 24 indexed item frame.');
 const pixels=view.frames[0],palette=spriteViewPalette(group,'item');
 check(Array.isArray(palette)&&palette.length===16&&palette.every(c=>/^#[0-9a-f]{6}$/i.test(c)),prefix+'The icon requires a 16-colour palette.');
 const draftPrefix='custom:'+group.id+':';
 for(const [key,d] of Object.entries(project.spriteStudio?.drafts||{}))if(key.startsWith(draftPrefix)){
  check(key===draftPrefix+'item:0'&&d?.width===24&&d.height===24&&Array.isArray(d.layers)&&d.layers.length>=1&&d.layers.length<=8&&d.layers.every(l=>indices(l.pixels))&&samePixels(mergeLayers(d.layers,576),pixels),prefix+'Save the completed icon layers before allocating this item.');
 }
 return {ref,name:item.name,price,description:lines.join('\\n'),pixels,palette};
}

export function allocateHeldRuleItems(original,files,engine,project,refs){
 const selected=[...new Set(refs)].sort();
 if(!selected.length)return {files,bindings:new Map(),rows:[]};
 check(selected.length<=HELD_CUSTOM_ITEM_LIMIT,'At most four distinct project-created held items can be allocated in one reviewed source build.');
 check(heldFormSourceSupported(original,engine),'Project-created held items require the exact reviewed Emerald Expansion 1.17.2 source.');
 const definitions=selected.map(ref=>validateHeldRuleItem(project,ref));
 const expectedSnag=installReviewedSnag(original,original,engine);
 const pristine=itemPaths.every(p=>equal(files.get(p),original.get(p)))&&snagPaths.every(p=>!files.has(p));
 const withSnag=itemPaths.every(p=>equal(files.get(p),expectedSnag.get(p)))&&snagPaths.every(p=>equal(files.get(p),expectedSnag.get(p)));
 check(pristine||withSnag,'Cannot append project-held items after conflicting item-table edits or incomplete Snag allocation.');
 // The reviewed native final item is 873. ITEM_FIELD_ARROW is a sentinel
 // tied to ITEMS_COUNT, not a native item record.
 const first=874+(withSnag?1:0),count=first+definitions.length;
 check(count<=880,'The reviewed item table allocation exceeds its bound.');
 const next=new Map(files),bindings=new Map(),rows=[];
 const constants=[],declarations=[],graphics=[],records=[];
 for(const [i,d] of definitions.entries()){
  const symbol='ITEM_PB_CUSTOM_'+i,graphic='PbCustomItem'+i;
  const pic='graphics/items/icons/pb_custom_item_'+i+'.png',pal='graphics/items/icon_palettes/pb_custom_item_'+i+'.pal';
  check(!next.has(pic)&&!next.has(pal),'Project held-item artwork path already exists: '+pic);
  constants.push('    '+symbol+',');
  declarations.push('extern const u32 gItemIcon_'+graphic+'[];','extern const u16 gItemIconPalette_'+graphic+'[];');
  graphics.push('const u32 gItemIcon_'+graphic+'[] = INCGFX_U32("'+pic+'", ".4bpp.smol");','const u16 gItemIconPalette_'+graphic+'[] = INCGFX_U16("'+pal+'", ".gbapal");');
  records.push(`    [${symbol}] =
    {
        .name = ITEM_NAME("${d.name}"),
        .price = ${d.price},
        .description = COMPOUND_STRING("${d.description}"),
        .pocket = POCKET_ITEMS,
        .sortType = ITEM_TYPE_HELD_ITEM,
        .type = ITEM_USE_BAG_MENU,
        .fieldUseFunc = ItemUseOutOfBattle_CannotUse,
        .iconPic = gItemIcon_${graphic},
        .iconPalette = gItemIconPalette_${graphic},
    },`);
  next.set(pic,spritePNG(d.pixels,24,24,d.palette));
  next.set(pal,sourceBytes('JASC-PAL\r\n0100\r\n16\r\n'+d.palette.map(c=>[1,3,5].map(n=>parseInt(c.slice(n,n+2),16)).join(' ')).join('\r\n')+'\r\n'));
  bindings.set(d.ref,symbol);rows.push({ref:d.ref,symbol,id:first+i,name:d.name});
 }
 const insert=(p,anchor,lines)=>{const text=sourceText(next.get(p));check(text.split(anchor).length===2,'Reviewed project-item source anchor changed: '+p);next.set(p,sourceBytes(text.replace(anchor,lines.join('\n')+'\n'+anchor)));};
 insert(itemPaths[0],'    ITEMS_COUNT,',constants);
 insert(itemPaths[1],'extern const u32 gItemIcon_AdamantCrystal[];',declarations);
 insert(itemPaths[2],'const u32 gItemIcon_AdamantCrystal[]',graphics);
 insert(itemPaths[3],'    [ITEM_POKESHI_DOLL] =',records);
 return {files:next,bindings,rows};
}
