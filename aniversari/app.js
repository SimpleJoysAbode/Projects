
'use strict';
const KEY='familie.aniversari.v1', PREF='familie.aniversari.leap.v1', MAX=2000;let policy='feb28';try{policy=localStorage.getItem(PREF)==='mar1'?'mar1':'feb28'}catch(e){}
const $=id=>document.getElementById(id);
const months=['ianuarie','februarie','martie','aprilie','mai','iunie','iulie','august','septembrie','octombrie','noiembrie','decembrie'];
const short=['ian','feb','mar','apr','mai','iun','iul','aug','sep','oct','noi','dec'];
const monthFmt=new Intl.DateTimeFormat('ro-RO',{month:'long',year:'numeric'});
const dateFmt=new Intl.DateTimeFormat('ro-RO',{day:'numeric',month:'long'});
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('ro').trim();
function makeDate(y,m,d){let t=new Date(0);t.setFullYear(y,m-1,d);t.setHours(12,0,0,0);return t}
const localToday=()=>{let n=new Date();return makeDate(n.getFullYear(),n.getMonth()+1,n.getDate())};
const utcDay=d=>{let t=new Date(0);t.setUTCFullYear(d.getFullYear(),d.getMonth(),d.getDate());t.setUTCHours(0,0,0,0);return t.getTime()/86400000};
const leap=y=>y%4===0&&(y%100!==0||y%400===0);
const daysIn=(y,m)=>m===2?(leap(y)?29:28):[4,6,9,11].includes(m)?30:31;
function occurrence(p,y,choice=policy){if(p.year!=null&&y<p.year)return null;if(p.month===2&&p.day===29&&!leap(y))return choice==='mar1'?makeDate(y,3,1):makeDate(y,2,28);return makeDate(y,p.month,p.day)}
function nextBirthday(p,t,choice=policy){let y=Math.max(t.getFullYear(),p.year??t.getFullYear()),d=occurrence(p,y,choice);if(utcDay(d)<utcDay(t))d=occurrence(p,y+1,choice);return d}
function validDate(d,m,y){return Number.isInteger(d)&&Number.isInteger(m)&&m>=1&&m<=12&&d>=1&&d<=daysIn(y===null?2000:y,m)&&(y===null||(Number.isInteger(y)&&y>=1&&y<=9999&&((y<localToday().getFullYear())||(y===localToday().getFullYear()&&(m<localToday().getMonth()+1||(m===localToday().getMonth()+1&&d<=localToday().getDate()))))))}
function sanitize(p){if(!p||typeof p!=='object'||typeof p.name!=='string')throw new Error('Înregistrare invalidă.');let name=p.name.trim().replace(/\s+/g,' '),day=Number(p.day),month=Number(p.month),year=p.year===null||p.year===undefined||p.year===''?null:Number(p.year);if(!name||name.length>100||!validDate(day,month,year))throw new Error('Nume sau dată invalidă.');let id=typeof p.id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(p.id)?p.id:newId();return {id,name,day,month,year,relation:typeof p.relation==='string'?p.relation.trim().slice(0,60):'',category:categoryOf(p)}}
function categoryOf(p){return p?.category==='friend'?'friend':'family'}
function categoryText(p){return categoryOf(p)==='friend'?'Prieteni':'Familie'}
function matchesCategory(p,filter){return filter==='all'||categoryOf(p)===filter}
function previewBirthdays(people){if(people.length<=2)return people;let a=people.find(p=>categoryOf(p)==='family'),b=people.find(p=>categoryOf(p)==='friend');return a&&b?[a,b]:people.slice(0,2)}
function newId(){return globalThis.crypto?.randomUUID?.()||'p'+Date.now().toString(36)+Math.random().toString(36).slice(2)}
let records=[],storageBlocked=false,readError=false,rawDamaged=null,restoreMode=false,lastRaw=null,dirty=false;
function normalizeRecords(a){if(!Array.isArray(a)||a.length>MAX)throw new Error('Backup invalid');let ids=new Set();return a.map((p,i)=>{let r=sanitize({...p,id:typeof p?.id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(p.id)?p.id:'legacy-'+i});let j=0;while(ids.has(r.id))r.id='legacy-'+i+'-'+(++j);ids.add(r.id);return r})}
const identity=p=>norm(p.name).replace(/\s+/g,' ')+'|'+p.day+'|'+p.month+'|'+(p.year??'');
function mergeRecords(current,incoming){let known=new Set(current.map(identity)),ids=new Set(current.map(p=>p.id)),next=[...current],duplicates=0;for(let p of incoming){if(known.has(identity(p))){duplicates++;continue}if(ids.has(p.id))p={...p,id:newId()};known.add(identity(p));ids.add(p.id);next.push(p)}if(next.length>MAX)throw new Error('Limita de '+MAX+' membri a fost depășită.');return {next,added:next.length-current.length,duplicates}}
function updateRecoveryUI(){$('recover').hidden=!readError||rawDamaged===null;$('restore').hidden=!readError||rawDamaged===null;$('leap-setting').value=policy}
function readCurrent(){let raw=localStorage.getItem(KEY);return {raw,data:raw===null?[]:normalizeRecords(JSON.parse(raw))}}
function getLatest(){if(dirty)return records;try{let s=readCurrent();if(s.raw!==lastRaw){records=s.data;lastRaw=s.raw}return records}catch(e){try{rawDamaged=localStorage.getItem(KEY);if(rawDamaged!==null){readError=true;updateRecoveryUI();throw Error('Datele locale nu pot fi citite. Folosește Backup și setări.')}}catch(e2){if(readError)throw e2}return records}}

function status(msg='',error=false){$('status').textContent=msg;$('status').classList.toggle('error',error)}
function load(){try{const s=readCurrent();lastRaw=s.raw;readError=false;rawDamaged=null;storageBlocked=false;return s.data}catch(e){try{rawDamaged=localStorage.getItem(KEY);readError=rawDamaged!==null}catch(err){readError=false}storageBlocked=true;status(readError?'Datele locale nu pot fi citite. Originalul nu va fi suprascris.':'Memoria browserului este indisponibilă. Exportă un backup înainte de închidere.',true);return []}}
function persist(next,recover=false){window.birthdaySync?.beforeWrite();if(readError&&!recover)throw new Error('Datele originale nu vor fi suprascrise. Folosește recuperarea din Backup și setări.');try{let raw=JSON.stringify(next);localStorage.setItem(KEY,raw);records=next;lastRaw=raw;storageBlocked=false;dirty=false;readError=false;rawDamaged=null;status('Salvat pe acest dispozitiv.')}catch(e){if(recover)throw new Error('Recuperarea nu a putut fi salvată. Originalul a fost păstrat.');records=next;storageBlocked=true;dirty=true;status('Modificările sunt doar în sesiunea curentă. Exportă un backup înainte de a închide.',true)}updateRecoveryUI();window.birthdaySync?.changed()}
records=load();
let today=localToday(), view=makeDate(today.getFullYear(),today.getMonth()+1,1), selected=null, mode='upcoming', editing=null,editingSnapshot=null, categoryFilter='all';try{let v=localStorage.getItem('familie.aniversari.categoryFilter.v1');if(v==='family'||v==='friend')categoryFilter=v}catch(e){}
function el(tag,cls,text){let e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function sameDay(a,b){return !!(a&&b&&a.getFullYear()===b.getFullYear()&&a.getMonth()===b.getMonth()&&a.getDate()===b.getDate())}
function visibleRecords(){return records.filter(p=>matchesCategory(p,categoryFilter))}
function birthdaysOn(d){return visibleRecords().filter(p=>sameDay(occurrence(p,d.getFullYear()),d)).sort((a,b)=>a.name.localeCompare(b.name,'ro'))}
function plural(n,one,many){return n+' '+(n===1?one:many)}
function calendar(){
  const y=view.getFullYear(),m=view.getMonth(),start=(makeDate(y,m+1,1).getDay()+6)%7, count=daysIn(y,m+1);$('prev').disabled=y===1&&m===0;$('next').disabled=y===9999&&m===11;
  $('month-title').textContent=monthFmt.format(view);
  $('month-count').textContent=plural(visibleRecords().filter(p=>occurrence(p,y)?.getMonth()===m).length,'aniversare','aniversări')+' în această lună';
  $('total-count').textContent=plural(visibleRecords().length,'persoană','persoane');
  for(const key of ['all','family','friend']){const btn=$('category-'+key);btn.setAttribute('aria-pressed',String(categoryFilter===key));btn.querySelector('.filter-count').textContent=String(records.filter(p=>matchesCategory(p,key)).length)}
  const g=$('grid');g.replaceChildren();for(const w of ['Lun','Mar','Mie','Joi','Vin','Sâm','Dum'])g.append(el('div','weekday',w));
  let total=Math.ceil((start+count)/7)*7;
  for(let i=0;i<total;i++){let day=i-start+1;if(day<1||day>count){g.append(el('div','day blank'));continue}
    const d=makeDate(y,m+1,day), people=birthdaysOn(d);
    const b=el('button','day');b.type='button';if(people.length){b.classList.add('has');b.dataset.category=people.every(p=>categoryOf(p)==='family')?'family':people.every(p=>categoryOf(p)==='friend')?'friend':'mixed'}if(sameDay(d,today))b.classList.add('today');if(sameDay(d,selected))b.classList.add('selected');
    b.setAttribute('aria-label',dateFmt.format(d)+(people.length?', '+people.map(p=>p.name+', '+categoryText(p)+', '+(ageText(p,y)||'vârstă necunoscută')).join('; '):', fără aniversări'));b.setAttribute('aria-pressed',String(!!sameDay(d,selected)));
    if(sameDay(d,today))b.setAttribute('aria-current','date');
    const t=el('div','day-top');t.append(el('strong','',String(day)));if(people.length)t.append(el('span','day-count',String(people.length)));b.append(t);
    for(const p of previewBirthdays(people)){let entry=el('span','day-entry'),name=el('span','day-name',p.name.split(' ')[0]),age=ageAt(p,y);entry.dataset.category=categoryOf(p);entry.append(name,el('span','day-age',age===null?'?':String(age)));entry.title=p.name+' · '+categoryText(p)+' · '+(ageText(p,y)||'Vârstă necunoscută');b.append(entry)}
    if(people.length>2)b.append(el('span','day-more','+'+(people.length-2)));
    b.addEventListener('click',()=>{selected=sameDay(selected,d)?null:d;render();if(innerWidth<=760&&selected)$('side-title').scrollIntoView({block:'nearest',behavior:'smooth'})});g.append(b);
  }
}
function relative(n){return n===0?'Astăzi':n===1?'Mâine':'În '+n+' zile'}
function ageAt(p,y){if(!Number.isInteger(p.year)||!Number.isInteger(y)||y<p.year)return null;return y-p.year}
function ageText(p,y){let a=ageAt(p,y);return a===null?'':a===1?'1 an':a+' ani'}
function row(p,d,isUpcoming){
  let b=el('button','person');b.type='button';b.dataset.category=categoryOf(p);let delta=utcDay(d)-utcDay(today);if(delta===0)b.classList.add('today-row');
  let date=el('div','person-date');date.append(el('strong','',String(p.day)),el('small','',short[p.month-1]));let info=el('div','');info.append(el('div','person-name',p.name));let chip=el('span','person-category',categoryText(p));chip.dataset.category=categoryOf(p);info.append(chip);
  let detail=[p.relation,p.year===null?'An necunoscut':'N. '+p.year].filter(Boolean).join(' · ');
  if(p.day!==d.getDate()||p.month!==d.getMonth()+1)detail+=(detail?' · ':'')+'Sărbătorită pe '+dateFmt.format(d);
  if(detail)info.append(el('span','person-details',detail));
  let summary=el('span','person-summary'),a=ageAt(p,d.getFullYear()),age=el('span','person-age',a===null?'—':String(a));if(a!==null)age.append(el('small','age-unit',a===1?'an':'ani'));else age.title='Anul nașterii nu este cunoscut';summary.append(age,el('span','person-relative',delta>=0&&isUpcoming?relative(delta):'Vârsta la aniversare'));b.append(date,info,summary);b.setAttribute('aria-label','Editează '+p.name+', '+p.day+' '+months[p.month-1]+', '+categoryText(p)+', '+(ageText(p,d.getFullYear())||'vârstă necunoscută'));b.addEventListener('click',()=>openEdit(p));return b
}
function empty(title,desc,canAdd){let e=el('div','empty');e.append(el('strong','',title),el('span','',desc));if(canAdd){let b=el('button','primary','+ Adaugă o aniversare');b.type='button';b.addEventListener('click',()=>openEdit(null,selected));e.append(b)}return e}
function list(){
  const root=$('people');root.replaceChildren();$('tabs').hidden=!!selected;$('selected-bar').hidden=!selected;$('side-add').hidden=!selected;$('search-box').hidden=!!selected||mode!=='all';
  $('upcoming').setAttribute('aria-pressed',String(mode==='upcoming'));$('all').setAttribute('aria-pressed',String(mode==='all'));
  $('list-note').textContent='';
  if(selected){$('side-title').textContent='Aniversări în ziua aleasă';$('selected-label').textContent=dateFmt.format(selected);let rows=birthdaysOn(selected);if(!rows.length)root.append(empty('Nicio aniversare','Poți adăuga o persoană pentru această zi.',true));else for(const p of rows)root.append(row(p,selected,true));return}
  $('side-title').textContent=mode==='all'?(categoryFilter==='family'?'Membrii familiei':categoryFilter==='friend'?'Prietenii':'Toate persoanele'):'Următoarele aniversări';
  if(!visibleRecords().length){root.append(empty(records.length?'Nicio persoană în această categorie':'Calendarul este gol','Adaugă o zi de naștere.',true));return}
  const entries=visibleRecords().map(p=>({p,d:nextBirthday(p,today)}));
  if(mode==='upcoming'){entries.sort((a,b)=>utcDay(a.d)-utcDay(b.d)||a.p.name.localeCompare(b.p.name,'ro'));for(const e of entries.slice(0,8))root.append(row(e.p,e.d,true));if(entries.length>8)$('list-note').textContent='Sunt afișate următoarele 8 aniversări. Vezi toate pentru lista completă.'}
  else {let q=norm($('search').value);let matches=entries.filter(e=>norm(e.p.name+' '+e.p.relation+' '+categoryText(e.p)).includes(q)).sort((a,b)=>a.p.name.localeCompare(b.p.name,'ro'));if(!matches.length)root.append(empty('Niciun rezultat','Încearcă alt nume.',false));else for(const e of matches)root.append(row(e.p,e.d,true));$('list-note').textContent=plural(matches.length,'persoană','persoane')}
}
function render(){today=localToday();calendar();list()}
function setCategoryFilter(value,redraw=true){categoryFilter=['all','family','friend'].includes(value)?value:'all';try{localStorage.setItem('familie.aniversari.categoryFilter.v1',categoryFilter)}catch(e){}if(redraw)render()}
for(const key of ['all','family','friend'])$('category-'+key).addEventListener('click',()=>setCategoryFilter(key));
function changeMonth(offset){let y=view.getFullYear(),m=view.getMonth();if((offset<0&&y===1&&m===0)||(offset>0&&y===9999&&m===11))return;view=makeDate(y,m+1+offset,1);selected=null;render()}
$('prev').onclick=()=>changeMonth(-1);$('next').onclick=()=>changeMonth(1);$('today').onclick=()=>{today=localToday();view=makeDate(today.getFullYear(),today.getMonth()+1,1);selected=null;mode='upcoming';render()};
$('upcoming').onclick=()=>{mode='upcoming';list()};$('all').onclick=()=>{mode='all';list()};$('clear').onclick=()=>{selected=null;list();calendar()};$('search').oninput=list;
for(let d=1;d<=31;d++)$('day').append(new Option(String(d),String(d)));
months.forEach((m,i)=>$('month').append(new Option(m,String(i+1))));
const edit=$('edit-dialog'),backup=$('backup-dialog');
function openEdit(p=null,d=null){if(readError){updateRecoveryUI();backup.showModal();return}editing=p?.id||null;editingSnapshot=p?JSON.stringify(p):null;$('form-title').textContent=p?'Editează aniversarea':'Adaugă o aniversare';$('name').value=p?.name||'';$('day').value=p?String(p.day):d?String(d.getDate()):'';$('month').value=p?String(p.month):d?String(d.getMonth()+1):'';$('year').value=p?.year??'';$('year').max=String(localToday().getFullYear());updateDayOptions(false);$('day').value=p?String(p.day):d?String(d.getDate()):'';$('relation').value=p?.relation||'';$('person-category').value=p?categoryOf(p):(categoryFilter==='friend'?'friend':'family');$('delete').hidden=!p;$('form-error').textContent='';edit.showModal()}
$('add').onclick=()=>openEdit(null,selected);$('side-add').onclick=()=>openEdit(null,selected);
$('close-edit').onclick=$('cancel').onclick=()=>edit.close();
$('edit-form').onsubmit=e=>{e.preventDefault();try{let p=sanitize({id:editing||newId(),name:$('name').value,day:$('day').value,month:$('month').value,year:$('year').value,relation:$('relation').value,category:$('person-category').value});if(!editing&&records.length>=MAX)throw new Error('Limita de '+MAX+' membri a fost atinsă.');let base=getLatest();if(editing&&JSON.stringify(base.find(r=>r.id===editing))!==editingSnapshot)throw new Error('Înregistrarea a fost modificată în altă filă. Redeschide-o înainte de editare.');if(!editing&&base.length>=MAX)throw new Error('Limita de '+MAX+' membri a fost atinsă.');if(base.some(r=>r.id!==editing&&identity(r)===identity(p))&&!confirm('Există deja o persoană cu același nume și aceeași dată. Salvezi totuși?'))return;let next=editing?base.map(r=>r.id===editing?p:r):[...base,p];persist(next);edit.close();selected=null;if(categoryFilter!=='all'&&categoryFilter!==categoryOf(p))setCategoryFilter(categoryOf(p),false);view=makeDate(today.getFullYear(),p.month,1);mode='all';$('search').value='';render()}catch(err){$('form-error').textContent=err.message==='Nume sau dată invalidă.'?'Verifică numele și data de naștere (inclusiv anul).':err.message}};
$('delete').onclick=()=>{try{let base=getLatest(),p=base.find(r=>r.id===editing);if(JSON.stringify(p)!==editingSnapshot)throw new Error('Înregistrarea s-a modificat. Redeschide-o înainte de ștergere.');if(p&&confirm('Ștergi aniversarea pentru '+p.name+'?')){persist(base.filter(r=>r.id!==editing));edit.close();render()}}catch(e){$('form-error').textContent=e.message}};
$('backup').onclick=()=>{updateRecoveryUI();backup.showModal()};$('close-backup').onclick=()=>backup.close();
for(const dlg of [edit,backup,$('jump-dialog')])dlg.addEventListener('click',e=>{if(e.target!==dlg)return;let r=dlg.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close()});
$('export').onclick=()=>{if(readError){status('Descarcă originalul deteriorat pentru recuperare.',true);return}let data=JSON.stringify({app:'aniversari',version:2,exportedAt:new Date().toISOString(),leapPolicy:policy,people:records},null,2);let u=URL.createObjectURL(new Blob([data],{type:'application/json'}));let a=el('a');a.href=u;let t=localToday();a.download='aniversari-backup-'+t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0')+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),15000);backup.close();status('Backup pregătit pentru descărcare.')};
$('import').onclick=()=>{restoreMode=false;$('import-file').click()};$('restore').onclick=()=>{restoreMode=true;$('import-file').click()};
$('import-file').onchange=async e=>{let f=e.target.files?.[0],recover=restoreMode;restoreMode=false;e.target.value='';if(!f)return;try{if(f.size>1500000)throw new Error('Fișierul este prea mare.');let x=JSON.parse(await f.text());if(x?.app!=='aniversari'||![1,2].includes(x.version))throw new Error('Fișierul nu este un backup valid al aplicației.');let incoming=normalizeRecords(x.people);if(recover){if(!readError)throw Error('Recuperarea nu mai este necesară.');if(!confirm('Înlocuiești datele deteriorate cu '+incoming.length+' aniversări din backup? Descarcă mai întâi originalul dacă ai nevoie de el.'))return;persist(incoming,true)}else{let base=getLatest(),m=mergeRecords(base,incoming);if(!m.added){backup.close();status('Nu sunt aniversări noi în acest backup.');return}if(!confirm('Adaugi '+plural(m.added,'aniversare','aniversări')+'? '+plural(m.duplicates,'duplicat ignorat','duplicate ignorate')+'. Datele existente sunt păstrate.'))return;persist(m.next)}if(x.leapPolicy==='mar1'||x.leapPolicy==='feb28'){if(recover||confirm('Aplici și preferința pentru 29 februarie din backup?')){policy=x.leapPolicy;try{localStorage.setItem(PREF,policy)}catch(e){}}}backup.close();mode='all';selected=null;$('search').value='';render();if(!storageBlocked)status('Backup importat.')}catch(err){backup.close();status('Import nereușit: '+err.message,true)}};
window.addEventListener('storage',e=>{if(e.key===PREF){policy=e.newValue==='mar1'?'mar1':'feb28';updateRecoveryUI();render()}else if((e.key===KEY||e.key===null)&&!dirty){records=load();updateRecoveryUI();render()}});window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
let reg=null;
if('serviceWorker' in navigator){navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).then(r=>reg=r).catch(()=>{})}
$('refresh').onclick=async()=>{if(!navigator.onLine){status('Conectează-te la internet pentru actualizare.',true);return}if(storageBlocked){status('Exportă un backup înainte de actualizare pentru a nu pierde datele nesalvate.',true);return}try{if(reg)await reg.update()}catch(e){}{let u=new URL(location.href);u.searchParams.set('v',String(Date.now()));location.replace(u.href)}};
document.addEventListener('visibilitychange',()=>{if(!document.hidden){let now=localToday();if(!sameDay(now,today)){if(view.getMonth()===today.getMonth()&&view.getFullYear()===today.getFullYear()){view=makeDate(now.getFullYear(),now.getMonth()+1,1);selected=null}render()}}});

const jump=$('jump-dialog');months.forEach((m,i)=>$('jump-month').append(new Option(m,String(i+1))));
$('month-title').onclick=()=>{$('jump-month').value=String(view.getMonth()+1);$('jump-year').value=String(view.getFullYear());$('jump-error').textContent='';jump.showModal()};
$('close-jump').onclick=$('cancel-jump').onclick=()=>jump.close();
$('jump-form').onsubmit=e=>{e.preventDefault();let y=Number($('jump-year').value),m=Number($('jump-month').value);if(!Number.isInteger(y)||y<1||y>9999||m<1||m>12){$('jump-error').textContent='Alege o lună și un an valid.';return}view=makeDate(y,m,1);selected=null;jump.close();render()};
$('leap-setting').onchange=()=>{policy=$('leap-setting').value==='mar1'?'mar1':'feb28';try{localStorage.setItem(PREF,policy);status('Preferință salvată.')}catch(e){status('Preferința rămâne doar în această sesiune.',true)}render()};
function updateDayOptions(keep=true){let d=keep?$('day').value:'',m=Number($('month').value),y=Number($('year').value)||2000,lim=m>=1&&m<=12?daysIn(y,m):31;$('day').replaceChildren(new Option('Zi',''));for(let i=1;i<=lim;i++)$('day').append(new Option(String(i),String(i)));$('day').value=Number(d)<=lim?d:''}
$('month').onchange=()=>updateDayOptions();$('year').addEventListener('input',()=>{if(!$('year').value||$('year').value.length>=4)updateDayOptions()});
function saveFile(data,name,type){const u=URL.createObjectURL(new Blob([data],{type})),a=el('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000)}
function icsDate(d){return String(d.getFullYear()).padStart(4,'0')+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0')}
function escapeICS(s){return String(s).replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,')}
function utf8Size(ch){let n=ch.codePointAt(0);return n<128?1:n<2048?2:n<65536?3:4}
function foldICS(line){let result='',bytes=0;for(const ch of line){let n=utf8Size(ch);if(bytes+n>75){result+='\r\n ';bytes=1}result+=ch;bytes+=n}return result}
function calendarICS(list,t,choice=policy){let stamp=new Date().toISOString().replace(/[-:]|\.\d{3}/g,''),lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//SimpleJoysAbode//Aniversari//RO','CALSCALE:GREGORIAN','METHOD:PUBLISH','X-WR-CALNAME:Aniversări'];for(const p of list){let d=nextBirthday(p,t,choice),rule=p.day===29&&p.month===2?(choice==='mar1'?'FREQ=YEARLY;BYYEARDAY=60':'FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1'):'FREQ=YEARLY;BYMONTH='+p.month+';BYMONTHDAY='+p.day;lines.push('BEGIN:VEVENT','UID:'+p.id+'@aniversari.local','DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+icsDate(d),'RRULE:'+rule,'SUMMARY:'+escapeICS('Aniversare: '+p.name),'CATEGORIES:'+escapeICS(categoryText(p)),'TRANSP:TRANSPARENT','BEGIN:VALARM','TRIGGER:-P1D','ACTION:DISPLAY','DESCRIPTION:'+escapeICS('Mâine: '+p.name),'END:VALARM','END:VEVENT')}lines.push('END:VCALENDAR');return lines.map(foldICS).join('\r\n')+'\r\n'}
$('export-ics').onclick=()=>{if(readError||!records.length){backup.close();status('Nu există aniversări disponibile pentru export.',true);return}if(!confirm('Fișierul conține nume și aniversări. Importul creează evenimente anuale cu o alertă cu o zi înainte, dacă este acceptată de calendar.'))return;saveFile(calendarICS(records,localToday()),'aniversari.ics','text/calendar');backup.close();status('Fișierul pentru calendar este pregătit.')};
$('recover').onclick=()=>{if(rawDamaged!==null)saveFile(rawDamaged,'aniversari-recuperare.txt','text/plain')};
function checkDate(){if(document.hidden)return;let now=localToday();if(!sameDay(now,today)){if(view.getMonth()===today.getMonth()&&view.getFullYear()===today.getFullYear()){view=makeDate(now.getFullYear(),now.getMonth()+1,1);selected=null}render()}}
window.addEventListener('focus',checkDate);setInterval(checkDate,30000);updateRecoveryUI();

render();

/* Month gestures: swipe or drag horizontally; preserve taps, vertical scroll and zoom. */
function swipeMonthOffset(dx,dy,threshold=48){return Math.abs(dx)>=threshold&&Math.abs(dx)>=Math.abs(dy)*1.3?(dx<0?1:-1):0}
function monthGestureAxis(dx,dy){if(Math.max(Math.abs(dx),Math.abs(dy))<10)return null;if(Math.abs(dx)>=Math.abs(dy)*1.3)return 'x';if(Math.abs(dy)>=Math.abs(dx)*1.15)return 'y';return null}
(function installMonthGestures(){
 const grid=$('grid'),panel=grid.closest('.calendar');if(!panel)return;
 let active=null,suppressUntil=0,wheelTotal=0,wheelFired=false,wheelReset=null,animation=null;
 panel.style.touchAction='pan-y pinch-zoom';panel.style.userSelect='none';panel.style.webkitUserSelect='none';panel.style.overscrollBehaviorX='contain';
 function navigate(offset){let previous=view.getTime();animation?.cancel();changeMonth(offset);if(view.getTime()!==previous&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&typeof grid.animate==='function')animation=grid.animate([{transform:'translateX('+(offset>0?14:-14)+'px)',opacity:.78},{transform:'translateX(0)',opacity:1}],{duration:180,easing:'ease-out'});}
 panel.addEventListener('pointerdown',e=>{if(!e.isPrimary){active=null;suppressUntil=Date.now()+400;return}if(e.pointerType==='mouse'&&e.button!==0)return;suppressUntil=0;active={id:e.pointerId,x:e.clientX,y:e.clientY,axis:null}},{passive:true});
 window.addEventListener('pointerdown',e=>{if(active&&active.id!==e.pointerId){active=null;suppressUntil=Date.now()+400}},{capture:true,passive:true});
 window.addEventListener('pointermove',e=>{if(!active||active.id!==e.pointerId)return;const dx=e.clientX-active.x,dy=e.clientY-active.y;if(!active.axis)active.axis=monthGestureAxis(dx,dy)},{passive:true});
 window.addEventListener('pointerup',e=>{if(!active||active.id!==e.pointerId)return;const g=active;active=null;const dx=e.clientX-g.x,dy=e.clientY-g.y;if((g.axis||monthGestureAxis(dx,dy))!=='x')return;if(Math.abs(dx)>=10)suppressUntil=Date.now()+400;const offset=swipeMonthOffset(dx,dy);if(offset)navigate(offset)},{capture:true,passive:true});
 window.addEventListener('pointercancel',e=>{if(active&&active.id===e.pointerId){if(active.axis==='x')suppressUntil=Date.now()+400;active=null}},{passive:true});
 window.addEventListener('blur',()=>{active=null});
 panel.addEventListener('click',e=>{if(e.detail!==0&&Date.now()<suppressUntil){e.preventDefault();e.stopImmediatePropagation();suppressUntil=0}},true);
 panel.addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey||!e.cancelable)return;const unit=e.deltaMode===1?16:e.deltaMode===2?panel.clientWidth:1,dx=e.deltaX*unit,dy=e.deltaY*unit;if(Math.abs(dx)<Math.abs(dy)*1.3||Math.abs(dx)<1)return;e.preventDefault();clearTimeout(wheelReset);wheelReset=setTimeout(()=>{wheelTotal=0;wheelFired=false},220);if(wheelFired)return;if(wheelTotal&&Math.sign(dx)!==Math.sign(wheelTotal))wheelTotal=0;wheelTotal+=dx;if(Math.abs(wheelTotal)>=64){wheelFired=true;navigate(wheelTotal>0?1:-1)}},{passive:false});
})();
