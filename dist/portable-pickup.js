// Semantic item-pickup templates deliberately carry no engine numeric IDs.
export const PICKUP_PRESETS=Object.freeze([
 ['Potion','ITEM_POTION'],['Poké Ball','ITEM_POKE_BALL'],['Rare Candy','ITEM_RARE_CANDY'],
 ['Bottle Cap','ITEM_BOTTLE_CAP'],['Gold Bottle Cap','ITEM_GOLD_BOTTLE_CAP'],
 ['Thunder Stone','ITEM_THUNDER_STONE'],['Magnet','ITEM_MAGNET'],['Oran Berry','ITEM_ORAN_BERRY']
].map(([name,symbol])=>({name,symbol})));
const boxes=v=>Array.isArray(v)&&v.length<=3&&v.every(t=>typeof t==='string'&&t.length>0&&t.length<=110&&/^[A-Za-z0-9 .,!?':;()\-\n]+$/.test(t)&&t.split('\n').every(l=>l.length<=32));
export function validatePortablePickup(r){
 const p=r?.pickup;
 if(r?.action!=='pickup'||r.trigger!=='interact'||r.blocksMovement!==false||typeof r.enabled!=='boolean'||!p||p.version!==1||!['visible','hidden'].includes(p.kind)||r.itemAppearance!==p.kind||typeof p.item?.name!=='string'||!p.item.name.trim()||p.item.name.length>120||p.item.symbol!==undefined&&!/^ITEM_[A-Z0-9_]{1,100}$/.test(p.item.symbol)||!Number.isInteger(p.quantity)||p.quantity<1||p.quantity>127||!boxes(p.pre)||!boxes(p.post)||p.kind==='hidden'&&(p.pre.length||p.post.length))throw Error('Choose an item name, quantity 1–127 and up to three short extra dialogue boxes per side (visible pickups only).');
 if(Object.keys(r).some(k=>!['action','trigger','enabled','blocksMovement','itemAppearance','pickup'].includes(k)))throw Error('Unknown pickup runtime field.');
 if(Object.keys(p.item).some(k=>!['name','symbol'].includes(k))||Object.keys(p).some(k=>!['version','kind','item','quantity','pre','post','binding'].includes(k)))throw Error('Pickup data must use semantic item names, not native IDs.');
 if(p.binding!==undefined&&(!p.binding||Object.keys(p.binding).some(k=>!['map','flag'].includes(k))||!/^[A-Za-z][A-Za-z0-9_]{0,95}$/.test(p.binding.map)||!/^FLAG_PB_NATIVE_ITEM_F4[0-9A-F]$/.test(p.binding.flag)))throw Error('Invalid reviewed pickup binding.');
 return p;
}
export function pickupSequence(p,pocket){
 return [...p.pre,'Check Bag space. If full, show the native Bag-full message; keep this pickup available.',
 'Found '+p.quantity+' × '+p.item.name+'! (native receipt and pickup fanfare)',
 'Put it in '+(pocket?'the '+pocket+' pocket':'the item’s native Bag pocket')+'.',
 'On success only: save the collection flag and '+(p.kind==='visible'?'remove the Poké Ball.':'disable the hidden item.'),...p.post];
}
export function previewPickup(p,bag,{slotLimit=Infinity,collected=false}={}){
 if(collected)return {ok:false,message:'Already collected.',next:bag};
 const k=p.item.symbol||'name:'+p.item.name.trim().toLowerCase(),count=bag.get(k)||0;
 if(!count&&bag.size>=slotLimit)return {ok:false,message:'There is no room in your Bag.',next:bag};
 const next=new Map(bag);next.set(k,count+p.quantity);
 return {ok:true,next};
}
