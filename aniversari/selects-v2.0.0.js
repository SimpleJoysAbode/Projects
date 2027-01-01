'use strict';
/* The native select remains the source of truth; branded top-layer popovers are progressive enhancement. */
(()=>{
 if(typeof HTMLElement==='undefined'||typeof HTMLElement.prototype.showPopover!=='function')return;
 const controls=[];let active=null,raf=0;
 const optList=s=>Array.from(s.options);
 const usable=o=>!o.disabled&&!o.hidden&&!(o.parentElement?.tagName==='OPTGROUP'&&o.parentElement.disabled);
 function make(tag,cls,text){const e=document.createElement(tag);e.className=cls;if(text!==undefined)e.textContent=text;return e}
 function close(focus=false){if(!active)return;const c=active;active=null;c.trigger.setAttribute('aria-expanded','false');try{if(c.popup.matches(':popover-open'))c.popup.hidePopover()}catch(e){}if(focus&&c.trigger.isConnected&&!c.trigger.disabled)c.trigger.focus({preventScroll:true})}
 function update(c){
  const s=c.native,option=s.selectedOptions[0],value=option?.textContent?.trim()||'Alege';
  if(c.value.textContent!==value)c.value.textContent=value;
  c.trigger.disabled=s.disabled;c.trigger.dataset.placeholder=String(!s.value);
  const title=s.getAttribute('aria-label')||c.label||'Selectează';
  c.trigger.setAttribute('aria-label',title+': '+value);
  if(s.validity?.valid)c.trigger.removeAttribute('aria-invalid');
  if(active===c&&s.disabled)close();
 }
 function refresh(){for(const c of controls)update(c)}
 function queueRefresh(){if(!raf)raf=requestAnimationFrame(()=>{raf=0;refresh()})}
 function place(c){if(active!==c)return;const r=c.trigger.getBoundingClientRect(),v=window.visualViewport;
  const leftEdge=v?.offsetLeft||0,topEdge=v?.offsetTop||0,w=v?.width||innerWidth,h=v?.height||innerHeight;
  if(r.bottom<topEdge||r.top>topEdge+h||r.right<leftEdge||r.left>leftEdge+w){close();return}
  const pad=8,spaceBelow=topEdge+h-r.bottom-pad-5,spaceAbove=r.top-topEdge-pad-5,max=Math.max(spaceBelow,spaceAbove),up=spaceBelow<Math.min(240,c.popup.scrollHeight)&&spaceAbove>spaceBelow;
  const width=Math.min(w-pad*2,Math.max(r.width,c.native.id==='day'?95:Math.min(230,w-pad*2)));
  c.popup.style.width=width+'px';c.popup.style.maxHeight=Math.max(50,Math.min(340,max))+'px';
  c.popup.style.left=Math.max(leftEdge+pad,Math.min(r.left,leftEdge+w-pad-width))+'px';
  c.popup.style.top=(up?Math.max(topEdge+pad,r.top-5-c.popup.getBoundingClientRect().height):r.bottom+5)+'px';
 }
 function choose(c,index){const o=optList(c.native)[index];if(!o||!usable(o))return;const prev=c.native.selectedIndex;c.native.selectedIndex=index;close(true);update(c);if(prev!==index){c.native.dispatchEvent(new Event('input',{bubbles:true}));c.native.dispatchEvent(new Event('change',{bubbles:true}));refresh()}}
 function focusAt(c,index){let options=c.items;if(!options.length)return;const valid=options.filter(x=>!x.disabled);if(!valid.length)return;let item=options[index];if(!item||item.disabled)item=valid[0];item.focus({preventScroll:true});item.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'})}
 function open(c,dir=0){
  if(c.native.disabled)return;if(active===c){close(true);return}close();active=c;c.trigger.setAttribute('aria-expanded','true');
  c.popup.replaceChildren();c.items=[];
  optList(c.native).forEach((o,index)=>{if(o.hidden)return;let item=make('button','select-option');item.type='button';item.setAttribute('role','option');item.setAttribute('aria-selected',String(index===c.native.selectedIndex));item.disabled=!usable(o);item.dataset.index=String(index);item.tabIndex=-1;item.append(make('span','option-label',o.textContent.trim()),make('span','option-check','✓'));item.onclick=()=>choose(c,index);c.popup.append(item);c.items.push(item)});
  try{c.popup.showPopover();place(c);const selected=c.items.findIndex(x=>Number(x.dataset.index)===c.native.selectedIndex&&!x.disabled);focusAt(c,dir===-1&&selected===-1?c.items.length-1:selected)}
  catch(e){close();c.native.classList.remove('select-native');c.native.removeAttribute('aria-hidden');c.native.tabIndex=c.nativeTabIndex;c.trigger.hidden=true;c.native.focus();try{c.native.showPicker?.()}catch(err){}}
 }
 function step(c,dir){const list=c.items.filter(x=>!x.disabled);if(!list.length)return;const i=list.indexOf(document.activeElement);const next=list[Math.max(0,Math.min(list.length-1,i<0?(dir>0?0:list.length-1):i+dir))];next.focus({preventScroll:true});next.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'})}
 let typed='',typedAt=0;
 function onKeys(c,e){if(active!==c)return;switch(e.key){case 'ArrowDown':case 'ArrowUp':e.preventDefault();step(c,e.key==='ArrowDown'?1:-1);break;case 'Home':case 'End':{e.preventDefault();const valid=c.items.filter(x=>!x.disabled),item=e.key==='Home'?valid[0]:valid.at(-1);item?.focus({preventScroll:true});item?.scrollIntoView({block:'nearest'});break}case 'Escape':e.preventDefault();e.stopPropagation();close(true);break;case 'Tab':close(true);break;default:if(e.key.length===1&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&e.key!==' '){const now=Date.now();typed=(now-typedAt<650?typed:'')+e.key;typedAt=now;const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();const found=c.items.find(x=>!x.disabled&&normalize(x.textContent).startsWith(normalize(typed)));if(found){e.preventDefault();found.focus({preventScroll:true});found.scrollIntoView({block:'nearest'})}}}}
 for(const s of document.querySelectorAll('select')){
  const shell=make('span','select-shell'),trigger=make('button','select-trigger'),value=make('span','select-value'),chevron=make('span','select-chevron'),popup=make('div','select-popup'),nativeTabIndex=s.tabIndex;
  trigger.type='button';trigger.id=s.id+'-trigger';popup.id=s.id+'-options';popup.setAttribute('popover','manual');popup.setAttribute('role','listbox');popup.setAttribute('aria-label',s.getAttribute('aria-label')||s.id);
  trigger.setAttribute('aria-haspopup','listbox');trigger.setAttribute('aria-controls',popup.id);trigger.setAttribute('aria-expanded','false');
  chevron.setAttribute('aria-hidden','true');trigger.append(value,chevron);
  const label=s.labels?.[0]?.firstChild?.textContent?.trim();
  s.before(shell);shell.append(s,trigger,popup);s.classList.add('select-native');s.tabIndex=-1;s.setAttribute('aria-hidden','true');
  const c={native:s,shell,trigger,value,popup,label,nativeTabIndex,items:[]};controls.push(c);
  trigger.onclick=()=>open(c);trigger.addEventListener('keydown',e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();open(c,e.key==='ArrowUp'?-1:1)}});popup.addEventListener('keydown',e=>onKeys(c,e));
  s.addEventListener('change',()=>update(c));s.addEventListener('invalid',e=>{if(!s.classList.contains('select-native'))return;e.preventDefault();trigger.setAttribute('aria-invalid','true');trigger.focus({preventScroll:false});if(active!==c)open(c)});
  popup.addEventListener('toggle',e=>{if(e.newState==='closed'&&active===c){active=null;trigger.setAttribute('aria-expanded','false')}});
  const obs=new MutationObserver(()=>{if(active===c&&(!s.isConnected||s.disabled))close();queueRefresh()});obs.observe(s,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['disabled','selected','hidden']});
  update(c);
 }
 document.addEventListener('pointerdown',e=>{if(active&&!active.shell.contains(e.target))close()},true);
 document.addEventListener('focusin',e=>{if(active&&!active.shell.contains(e.target))close()});
 document.addEventListener('close',e=>{if(active&&e.target.contains(active.shell))close();refresh()},true);
 document.addEventListener('click',queueRefresh,true);
 document.addEventListener('scroll',e=>{if(active&&!active.popup.contains(e.target))place(active)},true);
 window.addEventListener('resize',()=>{if(active)place(active)});
 window.visualViewport?.addEventListener('resize',()=>{if(active)place(active)});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)close()});
 window.appSelects={refresh,close};refresh();
})();