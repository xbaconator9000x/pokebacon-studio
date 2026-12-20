import {CUSTOM_MOVE_ANIMATIONS,CUSTOM_MOVE_TYPES,CUSTOM_MOVE_TEMPLATE,supportsCustomSourceMove} from './emerald-source-custom-move.js';

export function customSourceMoveUI({api,settings,files,content,actions,button,render,review}){
 const esc=api.esc,$=q=>content.querySelector(q),get=q=>$.call(null,'#'+q).value;
 const has=settings.customSourceMove!==undefined;
 const can=supportsCustomSourceMove(files,settings.engine);
 if(!can){
  content.innerHTML='<p>Creating a move is locked for this source. Import the supported Emerald Expansion source to use it.</p>';
  actions(has?button('customMoveRemove','Remove queued move'):'');
 }else{
  const b=settings.customSourceMove||CUSTOM_MOVE_TEMPLATE;
  const options=(list,value)=>list.map(k=>`<option value="${k}" ${k===value?'selected':''}>${k[0]+k.slice(1).toLowerCase()}</option>`).join('');
  content.innerHTML=`<p>Make one new single-target contact attack from the Stone Tap template, without replacing an existing move. It is physical, has 100% accuracy and is learned by Bulbasaur at level 2. Requires a source rebuild.</p>
   <label>Name<input id="customMoveName" maxlength="16" value="${esc(b.name)}"></label>
   <label>Type<select id="customMoveType">${options(CUSTOM_MOVE_TYPES,b.type)}</select></label>
   <label>Power<input id="customMovePower" type="number" min="1" max="250" step="1" value="${b.power}"></label>
   <label>PP<input id="customMovePP" type="number" min="1" max="40" step="1" value="${b.pp}"></label>
   <label>Existing animation<select id="customMoveAnimation">${options(Object.keys(CUSTOM_MOVE_ANIMATIONS),b.animation)}</select></label>
   <p>${has?'Queued for build: '+esc(b.name):'No new move queued.'}</p>
   <p>One new move per project. The existing move effects and ROM editors are separate. Older game builds cannot read this new move.</p>`;
  actions(button('customMoveSave',has?'Update queued move':'Queue new move','class="primary"')+(has?button('customMoveRemove','Remove queued move'):''));
  content.ownerDocument.querySelector('#customMoveSave').onclick=()=>{try{
   const next={name:get('customMoveName').trim(),type:get('customMoveType'),power:Number(get('customMovePower')),pp:Number(get('customMovePP')),animation:get('customMoveAnimation')};
   review(next);api.change(()=>settings.customSourceMove=next);api.refresh();render();
  }catch(e){api.error(e);}};
 }
 if(has)content.ownerDocument.querySelector('#customMoveRemove').onclick=()=>{api.change(()=>delete settings.customSourceMove);api.refresh();render();};
}
