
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
function sanitize(p){if(!p||typeof p!=='object'||typeof p.name!=='string')throw new Error('Înregistrare invalidă.');let name=p.name.trim().replace(/\s+/g,' '),day=Number(p.day),month=Number(p.month),year=p.year===null||p.year===undefined||p.year===''?null:Number(p.year);if(!name||name.length>100||!validDate(day,month,year))throw new Error('Nume sau dată invalidă.');let id=typeof p.id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(p.id)?p.id:newId();return {id,name,day,month,year,relation:typeof p.relation==='string'?p.relation.trim().slice(0,60):'',category:categoryOf(p),branch:branchOf(p),archived:isArchived(p),deathDate:validateDeathDate(p,day,month,year),createdAt:validCreatedAt(p.createdAt)}}
function categoryOf(p){return p?.category==='friend'?'friend':'family'}
function categoryText(p){return categoryOf(p)==='friend'?'Prieteni':'Familie'}
function branchOf(p){return categoryOf(p)==='family'&&['common','daiana','bogdan'].includes(p?.branch)?p.branch:'unknown'}
function branchText(p){return ({common:'Comună',daiana:'Daiana',bogdan:'Bogdan',unknown:'Nespecificată'})[branchOf(p)]}
function validCreatedAt(v){return Number.isSafeInteger(v)&&v>0&&v<=8640000000000000?v:null}
function isArchived(p){return p?.archived===true||typeof p?.deathDate==='string'&&p.deathDate.length>0}
function parseDeathDate(value){if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;let [y,m,d]=value.split('-').map(Number);if(y<1||m<1||m>12||d<1||d>daysIn(y,m))return null;return makeDate(y,m,d)}
function validateDeathDate(p,day,month,year){if(p.deathDate===null||p.deathDate===undefined||p.deathDate==='')return null;const date=parseDeathDate(p.deathDate);if(!date||utcDay(date)>utcDay(localToday()))throw Error('Data decesului trebuie să fie o dată validă, fără a fi în viitor.');if(year!==null&&utcDay(date)<utcDay(makeDate(year,month,day)))throw Error('Data decesului nu poate fi anterioară nașterii.');return p.deathDate}
function ageAtDeath(p){let d=parseDeathDate(p.deathDate);if(!d||p.year===null)return null;let a=d.getFullYear()-p.year;if(d.getMonth()+1<p.month||(d.getMonth()+1===p.month&&d.getDate()<p.day))a--;return a>=0?a:null}
/* Merge independent edits while preserving dependent birth, category and archive fields. */
function mergePersonFields(base,local,remote){
 if(!base||!local||!remote||base.id!==local.id||base.id!==remote.id)return null;
 const groups=[['name'],['day','month','year'],['category','branch'],['relation'],['archived','deathDate'],['createdAt']];
 const result={id:base.id},value=(p,k)=>p[k]??null,signature=(p,keys)=>JSON.stringify(keys.map(k=>value(p,k)));
 for(const keys of groups){const b=signature(base,keys),l=signature(local,keys),r=signature(remote,keys);
   if(l!==b&&r!==b&&l!==r)return null;
   const source=l!==b?local:remote;for(const k of keys)result[k]=value(source,k);
 }
 try{return sanitize(result)}catch(e){return null}
}
function matchesCategory(p,filter){return filter==='all'||categoryOf(p)===filter}
function matchesBranch(p,filter){return filter==='all'||categoryOf(p)==='family'&&branchOf(p)===filter}
function matchesActive(p,category,branch='all'){return !isArchived(p)&&matchesCategory(p,category)&&matchesBranch(p,category==='family'?branch:'all')}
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
function startupView(t){return makeDate(t.getFullYear(),t.getMonth()+1,1)}
let today=localToday(),view=startupView(today),selected=null,mode='upcoming',editing=null,editingSnapshot=null,categoryFilter='all',branchFilter='all',sortOrder='next',lastListKey=null,rememberedScroll=0,archivePage=0,returnToArchive=false;
let editFormEpoch=0,cancelClearsSearch=false;
const compactQuery=matchMedia('(max-width:599px) and (orientation:portrait), (max-width:570px) and (orientation:landscape) and (max-height:500px)');
function setCompactView(value){const layout=document.querySelector('.layout');if(layout.dataset.view==='list'&&$('people').clientHeight)rememberedScroll=$('people').scrollTop;layout.dataset.view=value;$('view-calendar').setAttribute('aria-pressed',String(value==='calendar'));$('view-list').setAttribute('aria-pressed',String(value==='list'));if(value==='list'){if($('people').clientHeight)$('people').scrollTop=rememberedScroll;list()}else updateCalendarDensity()}
function afterRecordSave(){render()}

function el(tag,cls,text){let e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function sameDay(a,b){return !!(a&&b&&a.getFullYear()===b.getFullYear()&&a.getMonth()===b.getMonth()&&a.getDate()===b.getDate())}
function activeRecords(){return records.filter(p=>!isArchived(p))}
/* Always show the earliest upcoming celebration across all active people,
   independently of the current list sorting, month, search and family filter. */
function nextCelebrations(people,t,choice=policy){
 let earliest=Infinity,date=null,entries=[];
 for(const person of people){
  if(isArchived(person))continue;
  const d=nextBirthday(person,t,choice),day=utcDay(d);
  if(!Number.isFinite(day)||day<utcDay(t))continue;
  if(day<earliest){earliest=day;date=d;entries=[]}
  if(day===earliest)entries.push({p:person,age:ageAt(person,d.getFullYear())});
 }
 if(!date)return null;
 entries.sort((a,b)=>a.p.name.localeCompare(b.p.name,'ro',{sensitivity:'base'})||a.p.id.localeCompare(b.p.id));
 return {date,entries,days:earliest-utcDay(t)};
}
let nextSummary=null,nextSummaryKey=null;
function nextAgeLabel(age){return age===null?'Vârstă necunoscută':age===0?'Ziua nașterii':age===1?'1 an':age+' ani'}
function renderNextBirthday(){
 const summary=nextCelebrations(records,today),button=$('next-birthday-open'),people=$('next-birthday-people');
 nextSummary=summary;
 const key=JSON.stringify([readError,summary?.date?.getTime(),summary?.days,summary?.entries.map(e=>[e.p.id,e.p.name,categoryOf(e.p),e.age])]);
 if(key===nextSummaryKey)return;
 nextSummaryKey=key;people.replaceChildren();
 $('next-birthday-extra').hidden=true;
 button.disabled=!summary;
 if(!summary){
  $('next-birthday-label').textContent='Următoarea aniversare';
  people.append(el('span','next-empty',readError?'Datele nu pot fi citite.': 'Nicio aniversare înregistrată.'));
  $('next-birthday-date').textContent='';$('next-birthday-countdown').textContent='';
  button.removeAttribute('aria-label');button.removeAttribute('title');return;
 }
 const {date,entries,days}=summary;
 $('next-birthday-label').textContent=days===0?(entries.length===1?'Aniversare astăzi':'Aniversări astăzi'):(entries.length===1?'Următoarea aniversare':'Următoarele aniversări');
 const dateLabel=dateFmt.format(date)+(date.getFullYear()!==today.getFullYear()?' '+date.getFullYear():'');
 $('next-birthday-date').textContent=dateLabel;
 $('next-birthday-countdown').textContent=relative(days);
 for(const e of entries.slice(0,2)){
  const item=el('span','next-person'),dot=el('span','next-person-dot'),name=el('span','next-person-name',e.p.name),age=el('span','next-person-age',nextAgeLabel(e.age));
  item.dataset.category=categoryOf(e.p);dot.setAttribute('aria-hidden','true');name.title=e.p.name;
  item.append(dot,name,age);people.append(item);
 }
 const extra=$('next-birthday-extra');
 if(entries.length>2){extra.textContent='+'+(entries.length-2);extra.hidden=false;extra.title='Alte aniversări în aceeași zi'}
 const details=entries.slice(0,2).map(e=>e.p.name+', '+nextAgeLabel(e.age)).join('; ');
 button.setAttribute('aria-label',$('next-birthday-label').textContent+': '+details+(entries.length>2?'; și alte '+(entries.length-2)+' persoane':'')+', '+dateLabel+', '+relative(days)+'. Vezi toate persoanele din această zi.');
 button.title='Vezi toate aniversările din '+dateLabel;
}
$('next-birthday-open').onclick=()=>{
 if(!nextSummary)return;
 const d=nextSummary.date;view=makeDate(d.getFullYear(),d.getMonth()+1,1);selected=d;
 categoryFilter='all';branchFilter='all';sortOrder='next';mode='upcoming';
 $('search').value='';resetListScroll();
 if(compactQuery.matches)setCompactView('list');render();
};
function visibleRecords(){return records.filter(p=>matchesActive(p,categoryFilter,branchFilter))}
function birthdaysOn(d){return visibleRecords().filter(p=>sameDay(occurrence(p,d.getFullYear()),d)).sort((a,b)=>a.name.localeCompare(b.name,'ro'))}
function plural(n,one,many){return n+' '+(n===1?one:many)}
function calendar(){
  const y=view.getFullYear(),m=view.getMonth(),start=(makeDate(y,m+1,1).getDay()+6)%7, count=daysIn(y,m+1);$('prev').disabled=y===1&&m===0;$('next').disabled=y===9999&&m===11;
  $('month-title').textContent=monthFmt.format(view);
  $('month-count').textContent=plural(visibleRecords().filter(p=>occurrence(p,y)?.getMonth()===m).length,'aniversare','aniversări')+' în această lună';
  $('total-count').textContent=plural(visibleRecords().length,'persoană','persoane');
  for(const key of ['all','family','friend']){const btn=$('category-'+key);btn.setAttribute('aria-pressed',String(categoryFilter===key));btn.querySelector('.filter-count').textContent=String(activeRecords().filter(p=>matchesCategory(p,key)).length)}
  const branches=$('family-branches'),branchSelect=$('branch-filter');branches.hidden=categoryFilter==='friend';document.querySelector('main').dataset.familyFilter=String(!branches.hidden);
  branchSelect.value=branchFilter;const labels={all:'Toate ramurile',common:'Familie comună',daiana:'Familia Daianei',bogdan:'Familia lui Bogdan',unknown:'Nespecificată'};
  for(const opt of branchSelect.options){const n=activeRecords().filter(p=>categoryOf(p)==='family'&&matchesBranch(p,opt.value)).length;const label=opt.value==='all'?(categoryFilter==='all'?'Ramura familiei':'Toată familia'):labels[opt.value]+' ('+n+')';if(opt.textContent!==label)opt.textContent=label}
  window.appSelects?.refresh();
  $('month-agenda').setAttribute('aria-label','Vezi toate aniversările din '+monthFmt.format(view));const g=$('grid');g.replaceChildren();for(const w of ['Lun','Mar','Mie','Joi','Vin','Sâm','Dum'])g.append(el('div','weekday',w));
  let total=Math.ceil((start+count)/7)*7;g.style.setProperty('--weeks',String(total/7));
  for(let i=0;i<total;i++){let day=i-start+1;if(day<1||day>count){g.append(el('div','day blank'));continue}
    const d=makeDate(y,m+1,day), people=birthdaysOn(d);
    const b=el('button','day');b.type='button';if(people.length){b.classList.add('has');b.dataset.category=people.every(p=>categoryOf(p)==='family')?'family':people.every(p=>categoryOf(p)==='friend')?'friend':'mixed'}if(sameDay(d,today))b.classList.add('today');if(sameDay(d,selected))b.classList.add('selected');
    b.setAttribute('aria-label',dateFmt.format(d)+(people.length?', '+people.map(p=>p.name+', '+categoryText(p)+(categoryOf(p)==='family'?' · '+branchText(p):'')+', '+(ageText(p,y)||'vârstă necunoscută')).join('; '):', fără aniversări'));b.setAttribute('aria-pressed',String(!!sameDay(d,selected)));
    if(sameDay(d,today))b.setAttribute('aria-current','date');
    const t=el('div','day-top');t.append(el('strong','',String(day)));
    if(people.length===1){const person=people[0],age=ageAt(person,y),pill=el('span','day-age day-top-age',age===null?'—':String(age));pill.dataset.category=categoryOf(person);pill.title=ageText(person,y)||'Vârstă necunoscută';t.append(pill);b.dataset.single='true'}
    else if(people.length>1)t.append(el('span','day-count',String(people.length)));
    b.append(t);
    for(const person of previewBirthdays(people)){const entry=el('span','day-entry'),name=el('span','day-name'),age=ageAt(person,y);entry.dataset.category=categoryOf(person);entry.dataset.branch=branchOf(person);name.dataset.fullName=person.name;name.append(el('span','day-name-line',person.name));entry.append(name);if(people.length!==1)entry.append(el('span','day-age',age===null?'—':String(age)));entry.title=person.name+' · '+categoryText(person)+(categoryOf(person)==='family'?' · '+branchText(person):'')+' · '+(ageText(person,y)||'Vârstă necunoscută');b.append(entry)}
    if(people.length){b.dataset.birthdayCount=String(people.length);const more=el('span','day-more');more.hidden=true;b.append(more)}
    b.addEventListener('click',()=>{selected=sameDay(selected,d)?null:d;resetListScroll();render();if(compactQuery.matches&&selected)setCompactView('list')});g.append(b);
  }
  updateCalendarDensity();
}
/* Fit whole words into the actual name column. Only shorten a name if it
   cannot fit in the allotted lines. Never split a word across lines. */
function packName(words,width,maxLines,measure){
 if(!words.length||width<=0||maxLines<1)return null;
 const lines=[];let current='';
 for(const word of words){
  if(measure(word)>width)return null;
  const joined=current?current+' '+word:word;
  if(measure(joined)<=width)current=joined;
  else{lines.push(current);if(lines.length>=maxLines)return null;current=word}
 }
 if(current)lines.push(current);return lines.length<=maxLines?lines:null;
}
function fitCalendarName(value,width,maxLines,measure){
 const words=String(value??'').trim().split(/\s+/).filter(Boolean);
 if(!words.length)return [''];
 const initial=w=>Array.from(w)[0]+'.';
 const first=words[0],last=words[words.length-1],candidates=[words];
 if(words.length>2)candidates.push([first,...words.slice(1,-1).map(initial),last],[first,last]);
 if(words.length>1)candidates.push([first,initial(last)],[initial(first),last]);
 candidates.push([first]);
 for(const candidate of candidates){const lines=packName(candidate,width,maxLines,measure);if(lines)return lines}
 // Very long single words stay on ONE line; CSS may truncate with an ellipsis.
 return [first];
}
let calendarTextContext;
function measureCalendarName(name){
 const css=getComputedStyle(name);
 if(calendarTextContext===undefined){try{calendarTextContext=document.createElement('canvas').getContext('2d')}catch(e){calendarTextContext=null}}
 const size=parseFloat(css.fontSize)||11;
 if(calendarTextContext){calendarTextContext.font=(css.fontWeight||'500')+' '+size+'px '+(css.fontFamily||'Arial');return text=>calendarTextContext.measureText(text).width}
 return text=>Array.from(text).length*size*.62;
}
function setDayName(name,maxLines){
 const width=Math.max(0,name.clientWidth-1),measure=measureCalendarName(name),lines=fitCalendarName(name.dataset.fullName,width,maxLines,measure);
 name.replaceChildren(...lines.map(line=>el('span','day-name-line',line)));
 return lines.join('\n');
}
function fitDayContents(cell,density){
 const entries=Array.from(cell.querySelectorAll('.day-entry')),more=cell.querySelector('.day-more'),top=cell.querySelector('.day-top');
 if(!entries.length||!more||!top)return;
 const count=Number(cell.dataset.birthdayCount)||entries.length;
 more.hidden=true;entries.forEach(entry=>{entry.hidden=density==='count'});
 if(density==='count')return;
 const css=getComputedStyle(cell),gap=parseFloat(css.rowGap)||0,padding=(parseFloat(css.paddingTop)||0)+(parseFloat(css.paddingBottom)||0);
 const budget=Math.max(0,cell.clientHeight-padding-1);
 const height=()=>{const children=Array.from(cell.children).filter(e=>!e.hidden);return children.reduce((sum,e)=>sum+e.getBoundingClientRect().height,0)+Math.max(0,children.length-1)*gap};
 const names=entries.map(e=>e.querySelector('.day-name'));
 names.forEach(name=>setDayName(name,1));
 // Keep at least one complete-line entry when the cell is tall enough.
 // The total birthday count remains visible in the header regardless.
 let shown=entries.length;
 while(shown>0&&height()>budget){entries[--shown].hidden=true}
 if(count>shown){more.textContent='+'+(count-shown);more.hidden=false;if(height()>budget)more.hidden=true}
 // Allocate remaining height to full two-line names, rather than clipping
 // the next person's row. Prefer keeping more people visible to extra lines.
 for(let i=0;i<shown;i++){
  const name=names[i],previous=name.textContent;
  setDayName(name,2);
  if(height()>budget)setDayName(name,1);
 }
}
function updateCalendarDensity(){
 const g=$('grid'),sample=g.querySelector('.day:not(.blank)');if(!sample||!g.clientHeight)return;
 const rect=sample.getBoundingClientRect(),density=rect.height<29?'count':rect.height<43?'tiny':rect.height<66?'short':'normal';
 g.dataset.density=density;g.dataset.nameWidth=rect.width<72?'narrow':'wide';
 for(const cell of g.querySelectorAll('.day.has'))fitDayContents(cell,density);
}
function relative(n){return n===0?'Astăzi':n===1?'Mâine':'În '+n+' zile'}
function ageAt(p,y){if(!Number.isInteger(p.year)||!Number.isInteger(y)||y<p.year)return null;return y-p.year}
function ageText(p,y){let a=ageAt(p,y);return a===null?'':a===1?'1 an':a+' ani'}
function row(p,d,isUpcoming){
  let b=el('button','person');b.type='button';b.dataset.category=categoryOf(p);b.dataset.personId=p.id;b.title=p.name;let delta=utcDay(d)-utcDay(today);if(delta===0)b.classList.add('today-row');
  let date=el('div','person-date');date.append(el('strong','',String(d.getDate())),el('small','',short[d.getMonth()]));let info=el('div','person-info');info.append(el('div','person-name',p.name));let chip=el('span','person-category',categoryText(p));chip.dataset.category=categoryOf(p);if(categoryOf(p)==='family'&&branchOf(p)!=='unknown')chip.append(el('span','branch-label',' · '+branchText(p)));info.append(chip);
  let detail=[p.relation,p.year===null?'An necunoscut':'N. '+p.year].filter(Boolean).join(' · ');
  if(p.day!==d.getDate()||p.month!==d.getMonth()+1)detail+=(detail?' · ':'')+'Născut(ă) pe '+p.day+' '+months[p.month-1];
  if(detail)info.append(el('span','person-details',detail));
  let summary=el('span','person-summary'),a=ageAt(p,d.getFullYear()),age=el('span','person-age',a===null?'—':String(a));if(a!==null)age.append(el('small','age-unit',a===1?'an':'ani'));else age.title='Anul nașterii nu este cunoscut';summary.append(age,el('span','person-relative',delta>=0&&isUpcoming?relative(delta):'Vârsta la aniversare'));b.append(date,info,summary);b.setAttribute('aria-label','Editează '+p.name+', '+p.day+' '+months[p.month-1]+', '+categoryText(p)+', '+(ageText(p,d.getFullYear())||'vârstă necunoscută'));b.addEventListener('click',()=>openEdit(p));return b
}
function empty(title,desc,canAdd){let e=el('div','empty');e.append(el('strong','',title),el('span','',desc));if(canAdd){let b=el('button','primary','+ Adaugă o aniversare');b.type='button';b.addEventListener('click',()=>openEdit(null,selected));e.append(b)}return e}
const SORT_COLUMNS={date:['next','date-desc'],name:['name','name-desc'],age:['age-desc','age-asc']};
function nextSortOrder(current,column){const orders=SORT_COLUMNS[column];return orders?(current===orders[0]?orders[1]:orders[0]):current}
function sortDirection(order){return ['date-desc','name-desc','age-desc'].includes(order)?'desc':'asc'}
function updateSortHeader(){
 for(const [column,orders] of Object.entries(SORT_COLUMNS)){
  const button=$('sort-'+column),active=orders.includes(sortOrder),direction=active?sortDirection(sortOrder):'none';
  button.setAttribute('aria-pressed',String(active));button.dataset.direction=direction;
  button.querySelector('.sort-arrow').textContent=active?(direction==='asc'?'↑':'↓'):'↕';
  const label={date:'Data aniversării',name:'Nume',age:'Vârsta'}[column];
  const next=sortDirection(nextSortOrder(sortOrder,column));
  button.setAttribute('aria-label',label+(active?(direction==='asc'?', sortare crescătoare':', sortare descrescătoare'):'')+'. Sortează '+(next==='asc'?'crescător':'descrescător')+'.');
 }
}
function sortEntries(entries,order){const name=(a,b)=>a.p.name.localeCompare(b.p.name,'ro',{sensitivity:'base'});return [...entries].sort((a,b)=>{
 if(order==='name'||order==='name-desc')return (order==='name'?1:-1)*name(a,b)||utcDay(a.d)-utcDay(b.d);
 if(order==='age-asc'||order==='age-desc'){const x=ageAt(a.p,a.d.getFullYear()),y=ageAt(b.p,b.d.getFullYear());if(x===null&&y!==null)return 1;if(y===null&&x!==null)return -1;if(x!==null&&y!==null&&x!==y)return order==='age-asc'?x-y:y-x;return name(a,b)}
 return (order==='date-desc'?-1:1)*(utcDay(a.d)-utcDay(b.d))||name(a,b);
 })}
function monthEntries(people,monthView){const y=monthView.getFullYear(),m=monthView.getMonth();return people.map(p=>({p,d:occurrence(p,y)})).filter(e=>e.d&&e.d.getMonth()===m)}
function listKey(q){return JSON.stringify([categoryFilter,branchFilter,mode,sortOrder,q,selected?utcDay(selected):null,mode==='month'?view.getTime():null])}
function resetListScroll(){lastListKey=null;rememberedScroll=0;const root=$('people');if(root)root.scrollTop=0}
function readListAnchor(root){if(!root.clientHeight)return null;const top=root.getBoundingClientRect().top;for(const child of root.children){if(!child.dataset.personId)continue;const rect=child.getBoundingClientRect();if(rect.bottom>top+1)return {id:child.dataset.personId,offset:rect.top-top}}return null}
function list(){
 updateSearchClear();updateSortHeader();
 const root=$('people'),q=norm($('search').value),key=listKey(q),same=key===lastListKey,wasVisible=root.clientHeight>0,anchor=same&&wasVisible?readListAnchor(root):null,oldTop=same?(wasVisible?root.scrollTop:rememberedScroll):0,focused=same?document.activeElement?.dataset?.personId:null;window.appSelects?.refresh();
 lastListKey=key;root.replaceChildren();
 $('tabs').hidden=!!selected;$('selected-bar').hidden=!selected;$('side-add').hidden=!selected;$('search-box').hidden=false;
 for(const [id,value] of [['upcoming','upcoming'],['month-list','month'],['all','all']])$(id).setAttribute('aria-pressed',String(mode===value));
 let entries;
 if(selected){$('side-title').textContent='Aniversări în ziua aleasă';$('selected-label').textContent=dateFmt.format(selected);entries=birthdaysOn(selected).map(p=>({p,d:selected}))}
 else if(mode==='month'){$('side-title').textContent='Aniversări · '+monthFmt.format(view);entries=monthEntries(visibleRecords(),view)}
 else{$('side-title').textContent=mode==='all'?(categoryFilter==='family'?'Membrii familiei':categoryFilter==='friend'?'Prietenii':'Toate persoanele'):'Următoarele aniversări';entries=visibleRecords().map(p=>({p,d:nextBirthday(p,today)}))}
 if(q)entries=entries.filter(e=>norm(e.p.name+' '+e.p.relation+' '+categoryText(e.p)+' '+(categoryOf(e.p)==='family'?branchText(e.p):'')).includes(q));
 entries=sortEntries(entries,sortOrder);
 const count=entries.length;
 $('list-note').textContent=count?plural(count,'persoană','persoane'):'';
 if(!count){root.append(empty(q?'Niciun rezultat':selected||mode==='month'?'Nicio aniversare':activeRecords().length?'Nicio persoană în această categorie':'Calendarul este gol',q?'Încearcă alt nume.':'Adaugă o zi de naștere.',!q));rememberedScroll=0;return}
 const fragment=document.createDocumentFragment(),rows=new Map();
 for(const e of entries){const item=row(e.p,e.d,true);rows.set(e.p.id,item);fragment.append(item)}
 root.append(fragment);
 if(root.clientHeight){root.scrollTop=oldTop;if(anchor&&rows.has(anchor.id)){const top=root.getBoundingClientRect().top,position=rows.get(anchor.id).getBoundingClientRect().top-top;root.scrollTop+=position-anchor.offset}rememberedScroll=root.scrollTop;if(focused&&rows.has(focused))rows.get(focused).focus({preventScroll:true})}else rememberedScroll=oldTop;
}
$('people').addEventListener('scroll',()=>{if($('people').clientHeight)rememberedScroll=$('people').scrollTop},{passive:true});
function render(){today=localToday();renderNextBirthday();calendar();list();$('archive-count').textContent=records.filter(isArchived).length?String(records.filter(isArchived).length):'';if($('archive-dialog').open)renderArchive()}
function setCategoryFilter(value,redraw=true){categoryFilter=['all','family','friend'].includes(value)?value:'all';branchFilter='all';resetListScroll();if(redraw)render()}
for(const key of ['all','family','friend'])$('category-'+key).addEventListener('click',()=>setCategoryFilter(key));
$('branch-filter').onchange=()=>{const v=$('branch-filter').value;branchFilter=['all','common','daiana','bogdan','unknown'].includes(v)?v:'all';if(branchFilter!=='all')categoryFilter='family';resetListScroll();render()};
for(const column of Object.keys(SORT_COLUMNS))$('sort-'+column).onclick=()=>{sortOrder=nextSortOrder(sortOrder,column);resetListScroll();list()};
$('view-calendar').onclick=()=>setCompactView('calendar');
$('view-list').onclick=()=>setCompactView('list');
function showMonthList(){selected=null;mode='month';sortOrder='next';$('search').value='';resetListScroll();calendar();setCompactView('list')}
$('month-list').onclick=showMonthList;
$('month-agenda').onclick=showMonthList;
function changeMonth(offset){let y=view.getFullYear(),m=view.getMonth();if((offset<0&&y===1&&m===0)||(offset>0&&y===9999&&m===11))return;const wasSelected=!!selected;view=makeDate(y,m+1+offset,1);selected=null;if(mode==='month'||wasSelected)resetListScroll();render()}
$('prev').onclick=()=>changeMonth(-1);$('next').onclick=()=>changeMonth(1);$('today').onclick=()=>{today=localToday();view=makeDate(today.getFullYear(),today.getMonth()+1,1);selected=null;mode='upcoming';sortOrder='next';$('search').value='';resetListScroll();setCompactView('calendar');render()};
$('upcoming').onclick=()=>{mode='upcoming';sortOrder='next';resetListScroll();list()};$('all').onclick=()=>{mode='all';resetListScroll();list()};$('clear').onclick=()=>{selected=null;resetListScroll();list();calendar()};$('search').oninput=()=>{resetListScroll();list()};
function updateSearchClear(){$('clear-search').hidden=!$('search').value.length}
function clearSearch(focusList=true){
 const input=$('search'),hadQuery=!!input.value.length;
 input.value='';updateSearchClear();
 if(hadQuery){resetListScroll();list()}
 if(focusList){input.blur();if($('people').clientHeight)$('people').focus({preventScroll:true})}
 return hadQuery;
}
$('clear-search').onclick=()=>clearSearch();
$('search').addEventListener('keydown',e=>{if(e.key==='Escape'&&$('search').value){e.preventDefault();e.stopPropagation();clearSearch()}});
$('search').addEventListener('search',()=>{resetListScroll();list()});

for(let d=1;d<=31;d++)$('day').append(new Option(String(d),String(d)));
months.forEach((m,i)=>$('month').append(new Option(m,String(i+1))));
const edit=$('edit-dialog'),backup=$('backup-dialog'),archive=$('archive-dialog');
function updatePersonFields(){const family=$('person-category').value==='family';$('family-branch-field').hidden=!family;$('family-branch').disabled=!family;const archived=$('person-archived').checked;$('death-date-field').hidden=!archived;$('death-date').disabled=!archived;window.appSelects?.refresh()}
$('person-category').onchange=updatePersonFields;$('person-archived').onchange=updatePersonFields;
function openEdit(p=null,d=null){if(readError){updateRecoveryUI();backup.showModal();return}editFormEpoch++;cancelClearsSearch=!!(p&&!returnToArchive&&$('search').value.length);editing=p?.id||null;editingSnapshot=p?JSON.stringify(p):null;$('form-title').textContent=p?'Editează aniversarea':'Adaugă o aniversare';$('name').value=p?.name||'';$('day').value=p?String(p.day):d?String(d.getDate()):'';$('month').value=p?String(p.month):d?String(d.getMonth()+1):'';$('year').value=p?.year??'';$('year').max=String(localToday().getFullYear());updateDayOptions(false);$('day').value=p?String(p.day):d?String(d.getDate()):'';$('relation').value=p?.relation||'';$('person-category').value=p?categoryOf(p):(categoryFilter==='friend'?'friend':'family');$('family-branch').value=p?branchOf(p):(categoryFilter==='family'&&branchFilter!=='all'?branchFilter:'unknown');$('person-archived').checked=isArchived(p);$('death-date').value=p?.deathDate||'';const t=localToday();$('death-date').max=String(t.getFullYear()).padStart(4,'0')+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0');$('person-more').open=isArchived(p);updatePersonFields();window.appSelects?.refresh();$('delete').hidden=!p;$('form-error').textContent='';edit.showModal()}
$('add').onclick=()=>openEdit(null,selected);$('side-add').onclick=()=>openEdit(null,selected);
function cancelEdit(){
 if(!edit.open)return;
 const clear=cancelClearsSearch;cancelClearsSearch=false;
 window.appSelects?.close();edit.close();
 if(clear)clearSearch();
}
$('close-edit').onclick=$('cancel').onclick=cancelEdit;
edit.addEventListener('cancel',e=>{e.preventDefault();cancelEdit()});
$('edit-form').onsubmit=e=>{e.preventDefault();try{let p=sanitize({id:editing||newId(),name:$('name').value,day:$('day').value,month:$('month').value,year:$('year').value,relation:$('relation').value,category:$('person-category').value,branch:$('family-branch').value,archived:$('person-archived').checked,deathDate:$('person-archived').checked?$('death-date').value:null,createdAt:editing?(JSON.parse(editingSnapshot)?.createdAt??null):Date.now()});let base=getLatest();if(editing){const current=base.find(r=>r.id===editing);if(!current)throw Error('Persoana a fost eliminată între timp. Datele din formular rămân aici.');if(JSON.stringify(current)!==editingSnapshot){const merged=mergePersonFields(JSON.parse(editingSnapshot),p,current);if(!merged)throw Error('Aceleași detalii au fost modificate între timp. Verifică persoana înainte de a salva. Datele din formular sunt păstrate.');p=merged;}}if(!editing&&base.length>=MAX)throw new Error('Limita de '+MAX+' membri a fost atinsă.');if(base.some(r=>r.id!==editing&&identity(r)===identity(p))&&(!editing||identity(base.find(r=>r.id===editing))!==identity(p))&&!confirm('Există deja o persoană cu același nume și aceeași dată. Salvezi totuși?'))return;let next=editing?base.map(r=>r.id===editing?p:r):[...base,p];persist(next);cancelClearsSearch=false;edit.close();afterRecordSave()}catch(err){$('form-error').textContent=err.message==='Nume sau dată invalidă.'?'Verifică numele și data de naștere (inclusiv anul).':err.message}};
$('delete').onclick=()=>{try{let base=getLatest(),p=base.find(r=>r.id===editing);if(JSON.stringify(p)!==editingSnapshot)throw new Error('Înregistrarea s-a modificat. Redeschide-o înainte de ștergere.');if(p&&confirm('Ștergi aniversarea pentru '+p.name+'?')){persist(base.filter(r=>r.id!==editing));cancelClearsSearch=false;edit.close();render()}}catch(e){$('form-error').textContent=e.message}};
$('backup').onclick=()=>{updateRecoveryUI();$('archive-count').textContent=records.filter(isArchived).length?String(records.filter(isArchived).length):'';backup.showModal()};$('close-backup').onclick=()=>backup.close();
for(const dlg of [edit,backup,$('jump-dialog'),archive])dlg.addEventListener('click',e=>{if(e.target!==dlg)return;let r=dlg.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom){if(dlg===edit)cancelEdit();else dlg.close()}});
$('export').onclick=()=>{if(readError){status('Descarcă originalul deteriorat pentru recuperare.',true);return}let data=JSON.stringify({app:'aniversari',version:3,exportedAt:new Date().toISOString(),leapPolicy:policy,people:records},null,2);let u=URL.createObjectURL(new Blob([data],{type:'application/json'}));let a=el('a');a.href=u;let t=localToday();a.download='aniversari-backup-'+t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0')+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),15000);backup.close();status('Backup pregătit pentru descărcare.')};
$('import').onclick=()=>{restoreMode=false;$('import-file').click()};$('restore').onclick=()=>{restoreMode=true;$('import-file').click()};
$('import-file').onchange=async e=>{let f=e.target.files?.[0],recover=restoreMode;restoreMode=false;e.target.value='';if(!f)return;try{if(f.size>1500000)throw new Error('Fișierul este prea mare.');let x=JSON.parse(await f.text());if(x?.app!=='aniversari'||![1,2,3].includes(x.version))throw new Error('Fișierul nu este un backup valid al aplicației.');let incoming=normalizeRecords(x.people);if(recover){if(!readError)throw Error('Recuperarea nu mai este necesară.');if(!confirm('Înlocuiești datele deteriorate cu '+incoming.length+' aniversări din backup? Descarcă mai întâi originalul dacă ai nevoie de el.'))return;persist(incoming,true)}else{let base=getLatest(),m=mergeRecords(base,incoming);if(!m.added){backup.close();status('Nu sunt aniversări noi în acest backup.');return}if(!confirm('Adaugi '+plural(m.added,'aniversare','aniversări')+'? '+plural(m.duplicates,'duplicat ignorat','duplicate ignorate')+'. Datele existente sunt păstrate.'))return;persist(m.next)}if(x.leapPolicy==='mar1'||x.leapPolicy==='feb28'){if(recover||confirm('Aplici și preferința pentru 29 februarie din backup?')){policy=x.leapPolicy;try{localStorage.setItem(PREF,policy)}catch(e){}}}backup.close();mode='all';selected=null;resetListScroll();$('search').value='';render();if(!storageBlocked)status('Backup importat.')}catch(err){backup.close();status('Import nereușit: '+err.message,true)}};
window.addEventListener('storage',e=>{if(e.key===PREF){policy=e.newValue==='mar1'?'mar1':'feb28';updateRecoveryUI();render()}else if((e.key===KEY||e.key===null)&&!dirty){records=load();updateRecoveryUI();render()}});window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
let reg=null;
if('serviceWorker' in navigator){navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).then(r=>reg=r).catch(()=>{})}
$('refresh').onclick=async()=>{if(!navigator.onLine){status('Conectează-te la internet pentru actualizare.',true);return}if(storageBlocked){status('Exportă un backup înainte de actualizare pentru a nu pierde datele nesalvate.',true);return}try{if(reg)await reg.update()}catch(e){}{let u=new URL(location.href);u.searchParams.set('v',String(Date.now()));location.replace(u.href)}};
document.addEventListener('visibilitychange',()=>{if(!document.hidden){let now=localToday();if(!sameDay(now,today)){if(view.getMonth()===today.getMonth()&&view.getFullYear()===today.getFullYear()){view=makeDate(now.getFullYear(),now.getMonth()+1,1);selected=null;resetListScroll()}render()}}});

const jump=$('jump-dialog');months.forEach((m,i)=>$('jump-month').append(new Option(m,String(i+1))));
$('month-title').onclick=()=>{$('jump-month').value=String(view.getMonth()+1);$('jump-year').value=String(view.getFullYear());$('jump-error').textContent='';window.appSelects?.refresh();jump.showModal()};
$('close-jump').onclick=$('cancel-jump').onclick=()=>jump.close();
$('jump-form').onsubmit=e=>{e.preventDefault();let y=Number($('jump-year').value),m=Number($('jump-month').value);if(!Number.isInteger(y)||y<1||y>9999||m<1||m>12){$('jump-error').textContent='Alege o lună și un an valid.';return}view=makeDate(y,m,1);selected=null;resetListScroll();jump.close();render()};
$('leap-setting').onchange=()=>{policy=$('leap-setting').value==='mar1'?'mar1':'feb28';try{localStorage.setItem(PREF,policy);status('Preferință salvată.')}catch(e){status('Preferința rămâne doar în această sesiune.',true)}render()};
function updateDayOptions(keep=true){let d=keep?$('day').value:'',m=Number($('month').value),y=Number($('year').value)||2000,lim=m>=1&&m<=12?daysIn(y,m):31;$('day').replaceChildren(new Option('Zi',''));for(let i=1;i<=lim;i++)$('day').append(new Option(String(i),String(i)));$('day').value=Number(d)<=lim?d:'';window.appSelects?.refresh()}
$('month').onchange=()=>updateDayOptions();$('year').addEventListener('input',()=>{if(!$('year').value||$('year').value.length>=4)updateDayOptions()});
function saveFile(data,name,type){const u=URL.createObjectURL(new Blob([data],{type})),a=el('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000)}
function icsDate(d){return String(d.getFullYear()).padStart(4,'0')+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0')}
function escapeICS(s){return String(s).replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,')}
function utf8Size(ch){let n=ch.codePointAt(0);return n<128?1:n<2048?2:n<65536?3:4}
function foldICS(line){let result='',bytes=0;for(const ch of line){let n=utf8Size(ch);if(bytes+n>75){result+='\r\n ';bytes=1}result+=ch;bytes+=n}return result}
function calendarICS(list,t,choice=policy){let stamp=new Date().toISOString().replace(/[-:]|\.\d{3}/g,''),lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//SimpleJoysAbode//Aniversari//RO','CALSCALE:GREGORIAN','METHOD:PUBLISH','X-WR-CALNAME:Aniversări'];for(const p of list.filter(p=>!isArchived(p))){let d=nextBirthday(p,t,choice),rule=p.day===29&&p.month===2?(choice==='mar1'?'FREQ=YEARLY;BYYEARDAY=60':'FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1'):'FREQ=YEARLY;BYMONTH='+p.month+';BYMONTHDAY='+p.day;lines.push('BEGIN:VEVENT','UID:'+p.id+'@aniversari.local','DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+icsDate(d),'RRULE:'+rule,'SUMMARY:'+escapeICS('Aniversare: '+p.name),'CATEGORIES:'+escapeICS(categoryText(p)),'TRANSP:TRANSPARENT','BEGIN:VALARM','TRIGGER:-P1D','ACTION:DISPLAY','DESCRIPTION:'+escapeICS('Mâine: '+p.name),'END:VALARM','END:VEVENT')}lines.push('END:VCALENDAR');return lines.map(foldICS).join('\r\n')+'\r\n'}
$('export-ics').onclick=()=>{if(readError||!activeRecords().length){backup.close();status('Nu există aniversări disponibile pentru export.',true);return}if(!confirm('Fișierul conține nume și aniversări. Importul creează evenimente anuale cu o alertă cu o zi înainte, dacă este acceptată de calendar.'))return;saveFile(calendarICS(records,localToday()),'aniversari.ics','text/calendar');backup.close();status('Fișierul pentru calendar este pregătit.')};
$('recover').onclick=()=>{if(rawDamaged!==null)saveFile(rawDamaged,'aniversari-recuperare.txt','text/plain')};
function checkDate(){if(document.hidden)return;let now=localToday();if(!sameDay(now,today)){if(view.getMonth()===today.getMonth()&&view.getFullYear()===today.getFullYear()){view=makeDate(now.getFullYear(),now.getMonth()+1,1);selected=null;resetListScroll()}render()}}
function renderArchive(){
 const q=norm($('archive-search').value),all=records.filter(p=>isArchived(p)&&norm(p.name+' '+p.relation+' '+categoryText(p)+' '+branchText(p)).includes(q)).sort((a,b)=>a.name.localeCompare(b.name,'ro',{sensitivity:'base'}));
 const size=5,pages=Math.max(1,Math.ceil(all.length/size));archivePage=Math.max(0,Math.min(archivePage,pages-1));
 const root=$('archive-list');root.replaceChildren();$('archive-page-label').textContent=all.length?plural(all.length,'persoană','persoane')+' · '+(archivePage+1)+' / '+pages:'';
 $('archive-prev').disabled=archivePage===0;$('archive-next').disabled=archivePage>=pages-1;
 if(!all.length)root.append(el('p','archive-empty',q?'Niciun rezultat.':'Arhiva este goală.'));
 for(const p of all.slice(archivePage*size,(archivePage+1)*size)){let b=el('button','archive-person');b.type='button';b.append(el('strong','',p.name));const born=String(p.day)+' '+months[p.month-1]+(p.year?' '+p.year:''),death=parseDeathDate(p.deathDate),age=ageAtDeath(p);let detail=born+(death?' – '+new Intl.DateTimeFormat('ro-RO',{day:'numeric',month:'long',year:'numeric'}).format(death):'');if(age!==null)detail+=' · '+age+' '+(age===1?'an':'ani');b.append(el('small','',detail));b.append(el('small','',categoryText(p)+(categoryOf(p)==='family'&&branchOf(p)!=='unknown'?' · '+branchText(p):'')+(p.relation?' · '+p.relation:'')));b.onclick=()=>{returnToArchive=true;archive.close();openEdit(p)};root.append(b)}
}
$('archive-open').onclick=()=>{backup.close();archivePage=0;$('archive-search').value='';archive.showModal();renderArchive()};
$('archive-close').onclick=()=>archive.close();
$('archive-search').oninput=()=>{archivePage=0;renderArchive()};
$('archive-prev').onclick=()=>{archivePage=Math.max(0,archivePage-1);renderArchive()};
$('archive-next').onclick=()=>{archivePage++;renderArchive()};
edit.addEventListener('close',()=>{if(returnToArchive){returnToArchive=false;if(!archive.open){archive.showModal();renderArchive()}}});
function reflowApp(){updateCalendarDensity()}
let reflowFrame=0;function scheduleReflow(){cancelAnimationFrame(reflowFrame);reflowFrame=requestAnimationFrame(reflowApp)}
if(typeof ResizeObserver==='function'){const observer=new ResizeObserver(scheduleReflow);observer.observe($('people'));observer.observe($('grid'))}
window.addEventListener('resize',scheduleReflow);compactQuery.addEventListener?.('change',()=>{scheduleReflow();list()});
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
