const $ = id => document.getElementById(id);
const ui = window.mygoActionControls;
const engine = window.mygoWotagei;
const choose = (zh,ja) => (window.__I18N?.lang ?? document.documentElement.lang) === 'ja' ? ja ?? zh : zh;
const dialog = $('actionConfigDialog');
const library = $('actionLibrary');
const search = $('layoutSearch');
const upper = $('layoutUpper');
const bottom = $('layoutSides');
const chips = $('chips');
const park = $('layoutPark');
const mainKeys = ['wave-left','arm-left','wave-right','arm-right'];
const sideIds = ['bUL','bL','bUR','bR'];
const normal = ['point','point-wave','clap','uo-spin','uo-break','peacock','fan','arm-press',
  'item-left','item-right','glow-color','oshi','grip','headbang','shoulder','techniques','oad','circle','dissolve-circle','deathwall','lift','crowd-surf','photo'];
const storage = 'mygo.action-layout.v2';
const categories = {
  all:['全部','すべて'], performance:['地下艺','ヲタ芸'], call:['应援动作','応援'],
  hands:['手部','手とペンライト'], movement:['基础','基本'], view:['视角与画面','視点と画面'], room:['房间与播放','ルームと再生']
};
const category = item => item.category === 'call' || ['clap','uo-spin','uo-break','fan','arm-press','headbang','shoulder'].includes(item.id)
  ? 'call' : item.category;
const defaults = () => ({upper:[...normal], sides:[...mainKeys]});
let items, live, draft, keys, tab='all', selected='', listening='', drag=null, messageTimer;
let blockedClick = false;
const originals = new Map();
const held = new Map();
const keyNames = {BracketLeft:'[',BracketRight:']',Slash:'/',Comma:',',Period:'.',Backslash:'\\',Quote:"'",Semicolon:';',Equal:'=',Backquote:'`',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→'};
const keyText = code => keyNames[code] || code.replace(/^(Key|Digit)/,'').replace(/^Numpad/,'N');
const name = id => {const item=items.get(id);return item ? choose(item.zh,item.ja) : id};
const actionKey = id => [...ui.lookupKeys(id,keys),...(id==='photo'?ui.aliasesFor(id):[])].map(keyText).join(' / ');
const make = (tag,cls,text) => {
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  if(text)el.textContent=text;
  if(tag==='button')el.type='button';
  return el;
};
const launch=make('button','b');
launch.id='actionConfigBtn';
launch.setAttribute('aria-haspopup','dialog');
launch.setAttribute('aria-controls',dialog.id);
$('setBtn').before(launch);
function notify(text=''){
  clearTimeout(messageTimer);
  $('layoutStatus').hidden=!text;
  $('layoutStatus').textContent=text;
  if(text)messageTimer=setTimeout(()=>notify(),2400);
}
function readJSON(key){
  try{return JSON.parse(localStorage.getItem(key))}catch{return null}
}
function keyConflict(id,code,bindings){
  if(!code)return '';
  if(ui.aliasesFor('photo').includes(code))return 'photo';
  for(const other of items.keys()){
    if(other!==id && ui.lookupKeys(other,bindings).includes(code))return other;
  }
  return '';
}
function loadLayout(){
  const stored=readJSON(storage);
  if(Array.isArray(stored?.upper)&&Array.isArray(stored.sides)&&stored.sides.length===4){
    const all=[...stored.sides,...stored.upper];
    if(new Set(all).size===all.length && stored.sides.every(id=>items.has(id)&&id!=='jump')){
      return {sides:stored.sides,upper:stored.upper.filter(id=>items.has(id)&&id!=='jump')};
    }
  }
  const state=defaults();
  // Migrate pins from the original simulator and keep its existing bindings.
  const pins=readJSON('masai.action-pins.v1') || {};
  state.upper=state.upper.filter(id=>pins[id]!==false);
  for(const [id,pin] of Object.entries(pins)){
    if(pin===true&&items.has(id)&&id!=='jump'&&!state.sides.includes(id)&&!state.upper.includes(id))state.upper.push(id);
  }
  return state;
}

function release(button){
  const entry=held.get(button);
  if(!entry)return;
  held.delete(button);
  button.classList.remove('on');
  button.setAttribute('aria-pressed','false');
  ui.release(entry.id,button);
}
function releaseAll(){
  for(const button of held.keys())release(button);
  ui.releaseAll();
}
function bind(button,item){
  const id=item.id;
  if(!item.hold){
    button.addEventListener('click',()=>{ui.press(id,button);paintActive()});
    return;
  }
  button.classList.add('hold');
  button.setAttribute('aria-pressed','false');
  function down(input){
    if(held.has(button)||!ui.press(id,button))return false;
    held.set(button,{input,id});
    button.classList.add('on');
    button.setAttribute('aria-pressed','true');
    return true;
  }
  button.addEventListener('pointerdown',e=>{
    if(e.button===0&&down(e.pointerId))button.setPointerCapture(e.pointerId);
  });
  for(const type of ['pointercancel','pointerup','lostpointercapture']){
    button.addEventListener(type,e=>{if(held.get(button)?.input===e.pointerId)release(button)});
  }
  button.addEventListener('keydown',e=>{
    if(e.code!=='Space'&&e.code!=='Enter')return;
    e.preventDefault();e.stopPropagation();
    if(!e.repeat)down(e.code);
  });
  button.addEventListener('keyup',e=>{if(held.get(button)?.input===e.code)release(button)});
  button.addEventListener('blur',()=>{if(typeof held.get(button)?.input==='string')release(button)});
  button.addEventListener('click',e=>{
    if(e.detail===0&&down(null))setTimeout(()=>{if(held.get(button)?.input===null)release(button)},180);
  });
}
function proxyButton(id,side){
  const b=make('button','layoutProxy');
  b.dataset.action=id;
  b.classList.toggle('longAction',name(id).length>5);
  b.title=name(id);b.setAttribute('aria-label',name(id));
  if(side)b.append(make('b','',name(id)));else b.textContent=name(id);
  const key=ui.keyFor(id);
  if(key)b.append(make(side?'span':'kbd','',keyText(key)));
  bind(b,items.get(id));
  return b;
}
function paintActive(){
  const motion=engine.roomPresence().motion;
  for(const b of document.querySelectorAll('#pad .layoutProxy[data-action^="technique:"]')){
    const id=b.dataset.action.slice(10);
    b.classList.toggle('on',motion?.id===id||held.has(b));
    b.classList.toggle('queued',motion?.next===id);
  }
}
function applyLayout(){
  releaseAll();
  // Keep native buttons in the document for their existing event handlers and dynamic labels.
  for(const target of originals.values())park.append(target);
  for(const b of chips.querySelectorAll('.layoutProxy'))b.remove();
  chips.querySelector('.wotagei-shortcut:empty')?.remove();
  if(!live.upper.includes('techniques')&&!live.sides.includes('techniques')&&!$('wotageiActions').hidden){
    $('wotageiToggle').click();
  }
  for(const id of live.upper){
    const button=originals.get(id)||proxyButton(id,false);
    delete button.dataset.side;
    button.dataset.action=id;
    chips.append(button);
  }
  for(const b of document.querySelectorAll('#big .layoutProxy'))b.remove();
  live.sides.forEach((id,i)=>{
    const native=$(sideIds[i]);
    native.classList.toggle('swapped',id!==mainKeys[i]);
    delete native.dataset.side;
    delete native.dataset.action;
    // The real circle button interprets long presses to leave a circle.
    const button=id===mainKeys[i]?native:id==='circle'?originals.get(id):proxyButton(id,true);
    if(button!==native)native.before(button);
    button.dataset.action=id;
    button.dataset.side=i;
  });
  paintActive();
}

function updateSelection(){
  for(const node of dialog.querySelectorAll('[data-action]')){
    const match=node.dataset.action===selected;
    node.classList.toggle('selected',match);
    node.closest('.editChip')?.classList.toggle('selected',match);
  }
}
function paintLibrary(){
  const query=search.value.trim().toLocaleLowerCase();
  const next=document.createDocumentFragment();
  const activeIds=new Set([...draft.upper,...draft.sides,'jump']);
  const source=[...items.values()].sort((a,b)=>Number(b.id.startsWith('technique:'))-Number(a.id.startsWith('technique:')));
  for(const item of source){
    if(query?![item.zh,item.ja].some(text=>text?.toLocaleLowerCase().includes(query)):tab!=='all'&&category(item)!==tab)continue;
    const id=item.id;
    const row=make('div','libRow');
    const action=make('button','libItem');
    action.dataset.action=id;
    action.disabled=id==='jump';
    action.append(make('span',action.disabled?'locked':'grip',action.disabled?'·':''),make('span','libLabel',name(id)));
    if(activeIds.has(id))action.append(make('span','placed','✓'));
    const label=actionKey(id);
    const key=make('button','libKey',listening===id?'…':label||'—');
    key.dataset.keyFor=id;
    key.classList.toggle('unset',!label);
    key.classList.toggle('listening',listening===id);
    key.title=name(id)+choose(' 快捷键',' キー');
    key.setAttribute('aria-label',key.title);
    const run=make('button','libRun','▶');
    run.title=(item.hold?choose('按住','長押し '):choose('执行','実行 '))+name(id);
    run.setAttribute('aria-label',run.title);
    if(item.hold)bind(run,item);
    else run.addEventListener('click',()=>{dialog.close();ui.press(id,run)});
    row.append(action,run,key);next.append(row);
  }
  if(!next.childNodes.length)next.append(make('p','',choose('没有匹配的动作','該当する動作がありません')));
  for(const b of held.keys())if(library.contains(b))release(b);
  library.replaceChildren(next);
  for(const b of $('layoutTabs').children)b.setAttribute('aria-pressed',String(!query&&b.dataset.group===tab));
  updateSelection();
}
function paintBoard(){
  upper.replaceChildren();
  $('layoutCount').textContent=draft.upper.length;
  for(const id of draft.upper){
    const group=make('span','editChip');
    const b=make('button','previewAction',name(id));b.dataset.action=id;
    const remove=make('button','removeAction','×');
    remove.dataset.remove=id;remove.setAttribute('aria-label',choose('移除'+name(id),name(id)+'を削除'));
    group.append(b,remove);upper.append(group);
  }
  const plus=make('button','','+');plus.id='layoutAdd';
  plus.setAttribute('aria-label',choose('添加到上方','上に追加'));upper.append(plus);
  for(const b of bottom.querySelectorAll('button'))b.remove();
  draft.sides.forEach((id,i)=>{
    const b=make('button',name(id).length>5?'longAction':'',name(id));
    b.dataset.side=i;b.dataset.action=id;b.title=name(id);bottom.append(b);
  });
  paintLibrary();
}
function addToTop(id,before){
  const slot=draft.sides.indexOf(id);
  if(slot>=0){
    // A fixed control can only move away when another action takes its place.
    if(!before){
      const fallback=mainKeys[slot];
      if(id===fallback||draft.sides.includes(fallback)){
        notify(choose('拖到上方已有按钮可交换','上のボタンと入れ替えてください'));return false;
      }
      draft.upper=draft.upper.filter(action=>action!==fallback);
      draft.sides[slot]=fallback;
    }else{
      draft.sides[slot]=before;
      draft.upper[draft.upper.indexOf(before)]=id;
      return true;
    }
  }
  const index=draft.upper.indexOf(id);
  const to=before?draft.upper.indexOf(before):-1;
  if(index!==-1)draft.upper.splice(index,1);
  draft.upper.splice(to<0?draft.upper.length:to,0,id);
  return true;
}
function place(id,target){
  if(!id||id==='jump'||!items.has(id)||!target)return;
  notify();
  if(target.id==='layoutJump'){
    notify(choose('跳跃键已固定','ジャンプは固定されています'));return;
  }
  const side=target.closest('[data-side]');
  let inserted=false;
  if(side){
    const i=Number(side.dataset.side),from=draft.sides.indexOf(id),prev=draft.sides[i];
    if(from>=0)draft.sides[from]=prev;
    const index=draft.upper.indexOf(id);
    if(index>=0)draft.upper[index]=prev;
    draft.sides[i]=id;
  }else if(upper.contains(target)){
    const before=target.closest('.editChip')?.querySelector('[data-action]').dataset.action;
    if(id===before)return;
    if(!addToTop(id,before))return;
    inserted=!before;
  }else return;
  selected='';paintBoard();
  if(inserted)upper.scrollTop=upper.scrollHeight;
}
function cancelCapture(){
  listening='';$('touchKeys').hidden=true;notify();
  library.querySelectorAll('.libKey.listening').forEach(b=>{
    b.classList.remove('listening');b.textContent=actionKey(b.dataset.keyFor)||'—';
  });
}
function setBinding(code){
  if(!listening)return;
  if(code==='Escape'){cancelCapture();return}
  if(!code||/^(Control|Alt|Shift|Meta)/.test(code))return;
  if(code==='Backspace'||code==='Delete')code='';
  const conflict=keyConflict(listening,code,keys);
  if(conflict){notify(choose('快捷键已用于「'+name(conflict)+'」','「'+name(conflict)+'」に割り当て済みです'));return}
  if(code&&!ui.validKey(code)){notify(choose('此按键不可用','このキーは使用できません'));return}
  keys.set(listening,code);
  cancelCapture();paintLibrary();
}
function captureKey(id){
  const again=listening===id;
  cancelCapture();if(again)return;
  listening=id;selected='';paintLibrary();
  library.querySelector('.libKey.listening')?.focus({preventScroll:true});
  if(matchMedia('(pointer:coarse)').matches){
    const picker=$('touchKeys');
    picker.replaceChildren();
    for(const c of '123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'){
      const code=(/\d/.test(c)?'Digit':'Key')+c;
      const b=make('button','',c);b.dataset.code=code;
      b.disabled=!!keyConflict(id,code,keys);picker.append(b);
    }
    for(const [code,label] of [['BracketLeft','['],['BracketRight',']'],['Backspace',choose('清除','解除')],['Escape',choose('取消','戻る')]]){
      const b=make('button','wideKey',label);b.dataset.code=code;picker.append(b);
    }
    picker.hidden=false;
  }else notify(choose('按下快捷键，退格清除','キーを押すか、Backspace で解除'));
}
function targetAt(x,y){
  const elem=document.elementFromPoint(x,y);
  if(!elem||!dialog.contains(elem))return null;
  return elem.closest('#layoutSides [data-side],#layoutJump,.editChip,#layoutAdd,#layoutUpper');
}
function endDrag(e){
  const d=drag;drag=null;
  if(!d?.ghost)return;
  d.ghost.remove();d.source.classList.remove('dragging');
  d.over?.classList.remove('over');
  blockedClick=true;
  if(e?.type==='pointerup')place(d.id,targetAt(e.clientX,e.clientY));
}
dialog.addEventListener('pointerdown',e=>{
  if(drag||e.button!==0)return;
  blockedClick=false;
  const source=e.target.closest('button[data-action]:not([disabled])');
  if(!source)return;
  cancelCapture();
  drag={id:source.dataset.action,source,pointer:e.pointerId,x:e.clientX,y:e.clientY};
  source.setPointerCapture(e.pointerId);
});
dialog.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.pointer)return;
  if(!drag.ghost){
    if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return;
    drag.ghost=make('div','',name(drag.id));drag.ghost.id='dragChip';
    dialog.append(drag.ghost);drag.source.classList.add('dragging');
  }
  drag.ghost.style.left=e.clientX+'px';
  drag.ghost.style.top=(e.clientY-(e.pointerType==='touch'?36:0))+'px';
  const target=targetAt(e.clientX,e.clientY);
  if(drag.over!==target){
    drag.over?.classList.remove('over');drag.over=target;
    if(target?.id!=='layoutJump')target?.classList.add('over');
  }
});
for(const type of ['pointerup','pointercancel','lostpointercapture']){
  dialog.addEventListener(type,e=>{if(drag?.pointer===e.pointerId)endDrag(e)});
}
dialog.addEventListener('click',e=>{
  if(blockedClick&&e.detail){blockedClick=false;return}
  const b=e.target.closest('button');
  if(e.target===upper&&selected){place(selected,upper);return}
  if(!b)return;
  if(b.dataset.code){setBinding(b.dataset.code);return}
  if(b.dataset.keyFor){captureKey(b.dataset.keyFor);return}
  cancelCapture();
  if(b.dataset.group){
    tab=b.dataset.group;search.value='';paintLibrary();library.scrollTop=0;
  }else if(b.dataset.remove){
    draft.upper=draft.upper.filter(x=>x!==b.dataset.remove);selected='';paintBoard();
  }else if(b.id==='layoutAdd'||(selected&&$('layoutBoard').contains(b)&&selected!==b.dataset.action)){
    if(selected)place(selected,b);
    else {search.focus();notify(choose('先选择一个动作','先に動作を選んでください'))}
  }else if(b.dataset.action){
    selected=selected===b.dataset.action?'':b.dataset.action;updateSelection();
  }else if(b.id==='layoutReset'){
    selected='';draft=defaults();keys=new Map();search.value='';tab='all';paintBoard();
  }else if(b.id==='layoutSave'){
    live=draft;ui.commitKeys(keys);
    try{localStorage.setItem(storage,JSON.stringify(live))}catch{window.__toast(choose('当前浏览器无法保存','保存できませんでした'))}
    applyLayout();dialog.close();
  }else if(b.id==='layoutCancel')dialog.close();
});
window.addEventListener('keydown',e=>{
  if(!dialog.open||!listening||e.isComposing)return;
  if(e.key==='Tab'){cancelCapture();return}
  e.preventDefault();e.stopImmediatePropagation();
  if(!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.repeat)setBinding(e.code);
},true);
search.addEventListener('input',()=>{cancelCapture();paintLibrary();library.scrollTop=0});
search.addEventListener('focus',cancelCapture);
dialog.addEventListener('close',()=>{
  for(const b of held.keys())if(library.contains(b))release(b);
  endDrag();cancelCapture();selected='';draft=null;
});
launch.addEventListener('click',()=>{
  releaseAll();
  draft={upper:[...live.upper],sides:[...live.sides]};keys=ui.draftKeys();
  tab='all';search.value='';selected='';
  paintBoard();dialog.showModal();library.scrollTop=0;upper.scrollTop=0;
  $('layoutCancel').focus({preventScroll:true});
});
function hydrate(){
  items=new Map(ui.items().map(item=>[item.id,item]));
  if(!live){
    for(const [id,item] of items){
      const target=$(item.targetId);
      if(target&&chips.contains(target))originals.set(id,target);
    }
  }
  live=loadLayout();
  applyLayout();
  refreshLanguage();
}

function refreshLanguage(){
  launch.textContent=choose('配置','操作設定');
  search.placeholder=choose('搜索动作','動作を検索');search.setAttribute('aria-label',search.placeholder);
  $('layoutTabs').replaceChildren();
  for(const [group,labels] of Object.entries(categories)){
    const b=make('button','',choose(...labels));b.dataset.group=group;$('layoutTabs').append(b);
  }
  // A language switch must not reload the layout or release held buttons.
  for(const b of document.querySelectorAll('#pad .layoutProxy')){
    const label=name(b.dataset.action);
    b.title=label;b.setAttribute('aria-label',label);
    b.classList.toggle('longAction',label.length>5);
    (b.querySelector('b')||b.firstChild).textContent=label;
  }
  if(dialog.open){
    cancelCapture();
    paintBoard();
  }
}
window.addEventListener('blur',()=>{endDrag();releaseAll()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){endDrag();releaseAll()}});
window.addEventListener('langchange',refreshLanguage);
window.addEventListener('mygo:techniquesloaded',hydrate);
window.addEventListener('mygo:motionchange',paintActive);
hydrate();
