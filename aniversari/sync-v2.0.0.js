'use strict';
/* Shared calendar. No credentials in source; only authenticated private GitHub Contents API. */
(()=>{
const DEFAULT='SimpleJoysAbode/scrabble-data', FILE='aniversari/birthdays.json';
const CONFIG='familie.aniversari.shared.config.v1', TOKEN='familie.aniversari.shared.token.v1', BASE='familie.aniversari.shared.baseline.v1', LOCK='familie.aniversari.shared.lock.v1', LIMIT=20000;
const FAST_POLL=3000, FALLBACK_POLL=6000, VERIFY_TTL=60000;
const idPattern=/^[a-zA-Z0-9_-]{1,100}$/;
function clone(x){return JSON.parse(JSON.stringify(x))}
function canon(p){return p?JSON.stringify([p.id,p.name,p.day,p.month,p.year??null,p.relation??'',categoryOf(p),branchOf(p),isArchived(p),p.deathDate??null,validCreatedAt(p.createdAt)]):'null'}
function eq(a,b){return canon(a)===canon(b)}
function sorted(list){return [...list].sort((a,b)=>a.id.localeCompare(b.id,'en'))}
function signature(list){return JSON.stringify(sorted(list).map(canon))}
function mapOf(list){return new Map(list.map(p=>[p.id,p]))}
function snapshot(x){
 if(!x||x.app!=='aniversari-shared'||![1,2,3].includes(x.version)||!Array.isArray(x.people)||!Array.isArray(x.deleted)||x.people.length>MAX||x.deleted.length>LIMIT)throw Error('Fișierul comun este invalid. Datele nu vor fi suprascrise.');
 const seen=new Set(),people=x.people.map(p=>{if(!p||typeof p.id!=='string'||!idPattern.test(p.id)||seen.has(p.id))throw Error('Identificatori comuni invalizi.');seen.add(p.id);return sanitize(p)});
 const deleted=[...new Set(x.deleted.map(id=>{if(typeof id!=='string'||!idPattern.test(id)||seen.has(id))throw Error('Istoric de ștergeri invalid.');return id}))].sort();
 return {app:'aniversari-shared',version:x.version,people:sorted(people),deleted};
}
function threeWay(base,local,remote,choices={}){
 const b=mapOf(base||[]),l=mapOf(local),r=mapOf(remote.people),deleted=new Set(remote.deleted),ids=new Set([...b.keys(),...l.keys(),...r.keys()]),result=[],conflicts=[];
 for(const id of ids){
  const before=b.get(id)||null,mine=l.get(id)||null,theirs=r.get(id)||null;
  let p=null,conflict=false;
  if(!base){if(mine&&theirs&&!eq(mine,theirs))conflict=true;else if(mine&&!theirs&&deleted.has(id))conflict=true;else p=mine||theirs;}
  else {
   const lc=!eq(mine,before),rc=!eq(theirs,before);
   if(lc&&rc&&!eq(mine,theirs)){p=mergePersonFields(before,mine,theirs);conflict=!p;}
   else if(!before&&mine&&!theirs&&deleted.has(id))conflict=true;
   else p=lc?mine:theirs;
  }
  if(conflict){
   const key=JSON.stringify([id,canon(before),canon(mine),canon(theirs),deleted.has(id)]);
   if(choices[key]==='local')p=mine;
   else if(choices[key]==='remote')p=theirs;
   else{conflicts.push({id,key,mine,theirs,before});continue}
  }
  if(p){result.push(p);deleted.delete(id)}
  else if(before||theirs||remote.deleted.includes(id)||mine)deleted.add(id);
 }
 if(conflicts.length)return {conflicts};
 if(result.length>MAX||deleted.size>LIMIT)throw Error('Limita de stocare comună a fost atinsă. Nu s-au suprascris date.');
 return {data:{app:'aniversari-shared',version:3,people:sorted(result),deleted:[...deleted].sort()},conflicts:[]};
}
function equalRemote(a,b){return a.version===b.version&&signature(a.people)===signature(b.people)&&JSON.stringify(a.deleted)===JSON.stringify(b.deleted)}
function targetName(s){s=String(s||'').trim();if(!/^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9_.-]{1,100}$/.test(s)||s.split('/')[1]==='.'||s.split('/')[1]==='..')throw Error('Introdu depozitul în format utilizator/nume-repo.');return s}
function readJSON(key){try{return JSON.parse(localStorage.getItem(key)||'null')}catch(e){return null}}
function getToken(){try{return sessionStorage.getItem(TOKEN)||localStorage.getItem(TOKEN)||''}catch(e){return ''}}
function storeToken(t,remember){let kept=false;try{localStorage.removeItem(TOKEN);sessionStorage.removeItem(TOKEN);if(remember){localStorage.setItem(TOKEN,t);kept=true}else{sessionStorage.setItem(TOKEN,t);kept=true}}catch(e){}return kept}
function clearToken(){try{localStorage.removeItem(TOKEN);sessionStorage.removeItem(TOKEN)}catch(e){}}
function writeJSON(key,v){localStorage.setItem(key,JSON.stringify(v))}
function getBaseline(target){const s=readJSON(BASE);if(s?.target!==target.toLowerCase()||!Array.isArray(s.people))return null;try{let p=snapshot({app:'aniversari-shared',version:3,people:s.people,deleted:s.deleted||[]});return {...s,people:p.people,deleted:p.deleted}}catch(e){throw Error('Baza de sincronizare locală este deteriorată. Exportă un backup și reconectează calendarul.')} }
let cfg=readJSON(CONFIG),token=getToken(),busy=false,applying=false,timer=null,conflicts=[],conflictChoices={},label='',state='local',connectedAt=null,backoff=0,editAccess=false;
let remoteCache=null,verified=null,pollFloor=0,lastReadAt=0,failures=0,authPaused=false,localQueued=false,allowMutation=false,queuedLocal=null,remaining=null,resetAt=0,lastWriteAt=0,firstSync=true;
try{if(cfg)targetName(cfg.repo)}catch(e){cfg=null}
const dlg=$('shared-dialog'),form=$('shared-form');
function paint(kind,msg,detail=''){if(state===kind&&label===msg&&$('shared-info').textContent===(detail||msg))return;state=kind;label=msg;$('shared-open').dataset.state=kind;$('shared-label').textContent=msg;$('shared-info').textContent=detail||msg;$('shared-info').dataset.error=String(kind==='error'||kind==='conflict');$('shared-now').disabled=busy||!token;$('shared-connect').disabled=busy;$('shared-change').disabled=busy;$('shared-disconnect').disabled=busy;}
function pending(){if(!cfg)return false;try{const base=getBaseline(cfg.repo);return base?signature(records)!==signature(base.people):records.length>0}catch(e){return true}}
function updatePanel(){
 const connected=!!(cfg&&token), base=cfg?(()=>{try{return getBaseline(cfg.repo)}catch(e){return null}})():null;
 $('shared-connected').hidden=!connected||editAccess;form.hidden=connected&&!editAccess;
 $('shared-target').textContent=cfg?.repo||'';$('shared-last').textContent=(connectedAt||base?.at)?'Ultima sincronizare: '+new Date(connectedAt||base.at).toLocaleString('ro-RO'):'Nicio sincronizare finalizată';
 if(!connected||editAccess){$('shared-repo').value=cfg?.repo||DEFAULT;$('shared-token').value='';try{$('shared-remember').checked=!!localStorage.getItem(TOKEN)}catch(e){$('shared-remember').checked=false}}
 $('shared-conflicts').hidden=!conflicts.length;
}
function encode(text){const bytes=new TextEncoder().encode(text);let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s)}
function decode(data){const raw=atob(data.replace(/\s/g,'')),a=Uint8Array.from(raw,c=>c.charCodeAt(0));return new TextDecoder('utf-8',{fatal:true}).decode(a)}
class ApiError extends Error{constructor(status,msg){super(msg);this.status=status}}
function retryDelay(code,attempt,retrySeconds=0,resetMs=0,now=Date.now(),rateRemaining=null){
 const rate=code===403||code===429;
 const exp=Math.min(300000,(rate?60000:5000)*2**Math.min(5,Math.max(0,attempt-1)));
 return Math.max(exp,retrySeconds>0?retrySeconds*1000:0,rateRemaining===0&&resetMs>now?resetMs-now+1000:0);
}
function getNumber(headers,key){const v=headers.get(key);if(v===null||v==='')return null;const n=Number(v);return Number.isFinite(n)&&n>=0?n:null}
function trackHeaders(res,contents){
 const n=getNumber(res.headers,'x-ratelimit-remaining'),reset=getNumber(res.headers,'x-ratelimit-reset');
 if(n!==null)remaining=n;if(reset!==null)resetAt=reset*1000;
 if(remaining===0&&resetAt>Date.now())backoff=Math.max(backoff,resetAt+1000);
 if(contents){const floor=getNumber(res.headers,'x-poll-interval');if(floor!==null)pollFloor=Math.max(0,floor*1000)}
}
function pollDelay(){const base=remoteCache?.etag?FAST_POLL:FALLBACK_POLL;const budget=remaining!==null&&remaining>0&&resetAt>Date.now()&&!remoteCache?.etag?Math.ceil((resetAt-Date.now())/Math.max(1,remaining)*3):0;return Math.max(base,pollFloor,Math.min(60000,budget))}
function resetConnection(){remoteCache=null;verified=null;pollFloor=0;lastReadAt=0;remaining=null;resetAt=0;backoff=0;failures=0;authPaused=false;firstSync=true;connectedAt=null}
async function api(repo,t,path,options={}){
 if(backoff>Date.now()&&remaining===0)throw new ApiError(429,'Limita GitHub a fost atinsă. Sincronizarea se reia automat.');
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),12000),safe=repo.split('/').map(encodeURIComponent).join('/');
 try{
  const res=await fetch('https://api.github.com/repos/'+safe+path,{method:options.method||'GET',headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+t,'X-GitHub-Api-Version':'2022-11-28',...(options.etag?{'If-None-Match':options.etag}:{}),...(options.body?{'Content-Type':'application/json'}:{})},...(options.body?{body:JSON.stringify(options.body)}:{}),cache:'no-store',redirect:'error',signal:controller.signal});
  trackHeaders(res,options.contents===true);
  if(res.status===304&&options.withHeaders)return {notModified:true,etag:res.headers.get('etag')||options.etag};
  if(!res.ok){const code=res.status;if(code===401)authPaused=true;
   if(code===403||code===429){const retry=getNumber(res.headers,'retry-after')||0;backoff=Math.max(backoff,Date.now()+retryDelay(code,failures+1,retry,resetAt,Date.now(),remaining))}
   throw new ApiError(code,code===401?'Token invalid sau expirat. Reconectează accesul.':code===403||code===429?'Acces refuzat sau limită GitHub atinsă. Se va reîncerca automat.':code===404?'Depozitul sau fișierul nu poate fi accesat.':code===409||code===422?'Fișierul comun s-a modificat simultan.':'GitHub nu este disponibil ('+code+').')}
  const data=await res.json();return options.withHeaders?{data,etag:res.headers.get('etag')}:data;
 }catch(e){if(e.name==='AbortError')throw Error('GitHub nu a răspuns. Modificările locale sunt păstrate.');if(e instanceof ApiError)throw e;throw Error('Conexiunea cu GitHub nu a reușit. Modificările locale sunt păstrate.')}finally{clearTimeout(timeout)}
}
async function verify(repo,t){
 const meta=await api(repo,t,'');
 if(meta.private!==true||String(meta.full_name).toLowerCase()!==repo.toLowerCase()||meta.archived===true||typeof meta.default_branch!=='string')throw Error('Alege un depozit GitHub privat, activ, cu acces de scriere. Datele nu sunt trimise către depozite publice.');
 if(meta.permissions?.push===false)throw Error('Tokenul nu are drept de scriere în depozit.');
 if(verified&&verified.repo===repo&&verified.branch!==meta.default_branch)remoteCache=null;
 verified={repo,branch:meta.default_branch,at:Date.now()};return meta.default_branch;
}
async function verifyCached(repo,t){return verified?.repo===repo&&Date.now()-verified.at<VERIFY_TTL?verified.branch:verify(repo,t)}
function filePath(branch){return '/contents/'+FILE+'?ref='+encodeURIComponent(branch)}
async function fetchRemote(repo,t,branch,force=false){
 const key=repo.toLowerCase()+'|'+branch,prior=remoteCache?.key===key?remoteCache:null;
 lastReadAt=Date.now();
 const response=await api(repo,t,filePath(branch),{withHeaders:true,contents:true,etag:force?null:prior?.etag});
 if(response.notModified){if(!prior)throw Error('Răspuns de sincronizare incomplet.');return prior.remote}
 const x=response.data;if(x.type!=='file'||x.encoding!=='base64'||typeof x.content!=='string'||typeof x.sha!=='string')throw Error('Fișierul comun nu poate fi citit.');
 let data;try{data=JSON.parse(decode(x.content))}catch(e){throw Error('Fișierul comun este deteriorat. Nu va fi suprascris.')}
 const remote={sha:x.sha,data:snapshot(data)};remoteCache={key,etag:response.etag,remote};return remote;
}
async function putRemote(repo,t,branch,data,sha){
 if(lastWriteAt&&Date.now()-lastWriteAt<1000)await new Promise(r=>setTimeout(r,1000-(Date.now()-lastWriteAt)));
 let body={message:'Update shared birthday calendar',content:encode(JSON.stringify(data,null,2)+'\n'),branch};if(sha)body.sha=sha;
 lastWriteAt=Date.now();try{return await api(repo,t,'/contents/'+FILE,{method:'PUT',body})}finally{remoteCache=null}
}
function describe(p){return p?p.name+' · '+categoryText(p)+(categoryOf(p)==='family'?' · '+branchText(p):'')+' · '+p.day+' '+months[p.month-1]+(p.year?' '+p.year:'')+(p.relation?' · '+p.relation:'')+(isArchived(p)?' · Arhivă'+(p.deathDate?' ('+p.deathDate+')':''):''):'Ștearsă / absentă'}
function showConflicts(items){
 conflicts=items;conflictChoices={};const list=$('shared-conflict-list');list.replaceChildren();let i=0;
 for(const c of items){const box=el('div','conflict-row');box.append(el('strong','',c.mine?.name||c.theirs?.name||c.before?.name||'Aniversare'));for(const [v,title,p] of [['local','Pe acest dispozitiv',c.mine],['remote','În calendarul comun',c.theirs]]){const lab=el('label',''),input=el('input');input.type='radio';input.name='conflict-'+i;input.value=v;input.addEventListener('change',()=>{conflictChoices[c.key]=v;$('shared-resolve').disabled=Object.keys(conflictChoices).length!==conflicts.length});lab.append(input,el('span','',title+': '+describe(p)));box.append(lab)}list.append(box);i++}
 $('shared-resolve').disabled=true;$('shared-conflicts').hidden=false;paint('conflict','Conflicte de rezolvat','Există '+items.length+' modificări incompatibile. Alege versiunile înainte de sincronizare.');
}
async function withLock(fn,manual){if(navigator.locks?.request)return navigator.locks.request(LOCK,{mode:'exclusive',ifAvailable:!manual},lock=>lock?fn():false);return fn()}
function localSignature(){getLatest();return signature(records)}
async function sync(manual=false,choices={}){
 if(!cfg||!token||busy||authPaused||(!manual&&document.hidden))return false;
 if(Date.now()<backoff){schedule(backoff-Date.now());return false}
 if(!manual&&(localQueued||(typeof edit!=='undefined'&&edit.open)||(typeof backup!=='undefined'&&backup.open)||(dlg.open&&editAccess)||conflicts.length)){schedule(pollDelay());return false}
 if(!navigator.onLine){paint('pending','Offline · modificări locale','Sincronizarea va continua când revine conexiunea.');return false}
 if(readError){paint('error','Recuperează datele locale','Rezolvă problema de stocare din Backup și setări înainte de sincronizare.');return false}
 busy=true;if(manual||pending()||state!=='synced')paint('busy','Sincronizare…','Se verifică calendarul privat.');const repo=cfg.repo,t=token;
 try{
  return await withLock(async()=>{
   if(!cfg||cfg.repo!==repo||token!==t)return false;
   const branch=await verifyCached(repo,t);
   for(let attempt=0;attempt<3;attempt++){
    const remote=await fetchRemote(repo,t,branch,attempt>0),base=getBaseline(repo);
    const local=clone(getLatest()),localSig=signature(local);
    const merged=threeWay(base?base.people:null,local,remote.data,choices);
    if(merged.conflicts.length){showConflicts(merged.conflicts);return false}
    if(localSignature()!==localSig){continue}
    if(!equalRemote(merged.data,remote.data)){
     // Recheck the repository visibility immediately before each write.
     const checked=await verify(repo,t);if(checked!==branch)throw Error('Ramura depozitului s-a schimbat. Reconectează calendarul.');
     if(localSignature()!==localSig)continue;
     try{await putRemote(repo,t,branch,merged.data,remote.sha)}catch(e){if((e.status===409||e.status===422)&&attempt<2)continue;throw e}
    }
    // Never replace edits that another tab made during the request. Next sync merges again.
    if(localSignature()!==localSig){paint('pending','Modificări în așteptare','Au apărut alte modificări locale. Se vor sincroniza la următoarea verificare.');schedule(1500);return false}
    const dataChanged=signature(records)!==signature(merged.data.people),baseChanged=!base||signature(base.people)!==signature(merged.data.people)||JSON.stringify(base.deleted)!==JSON.stringify(merged.data.deleted);
    applying=true;
    try{if(dataChanged)persist(merged.data.people);if(storageBlocked)throw Error('Datele comune sunt salvate pe GitHub, dar browserul nu poate salva copia locală.');if(baseChanged)writeJSON(BASE,{target:repo.toLowerCase(),people:merged.data.people,deleted:merged.data.deleted,at:Date.now()});}
    finally{applying=false}
    conflicts=[];conflictChoices={};$('shared-conflicts').hidden=true;failures=0;if(backoff<=Date.now())backoff=0;connectedAt=Date.now();if(firstSync){firstSync=false;if(typeof applyInitialSharedView==='function')applyInitialSharedView();}if(dataChanged)render();paint('synced','Calendar sincronizat','Calendar comun actualizat.');if(dlg.open&&!editAccess)updatePanel();return true;
   }
   throw Error('Au existat modificări simultane. Încearcă din nou; datele locale sunt păstrate.');
  },manual)
 }catch(e){failures++;backoff=Math.max(backoff,Date.now()+retryDelay(e.status||0,failures,0,resetAt,Date.now(),remaining));paint('error','Sincronizare indisponibilă',e.message||'Sincronizarea nu a reușit.');return false}
 finally{busy=false;$('shared-now').disabled=!token;$('shared-connect').disabled=false;$('shared-change').disabled=false;$('shared-disconnect').disabled=false;if(state==='busy')paint(pending()?'pending':'synced',pending()?'Modificări în așteptare':'Calendar comun');if(queuedLocal){const run=queuedLocal;queuedLocal=null;run()}schedule(pending()?100:pollDelay());}
}
function schedule(ms=pollDelay()){clearTimeout(timer);timer=null;if(!cfg||!token||authPaused||conflicts.length||document.hidden||!navigator.onLine)return;const delay=Math.max(0,ms,backoff-Date.now(),lastReadAt+pollFloor-Date.now());timer=setTimeout(()=>{timer=null;sync()},delay)}
function changed(){if(applying)return;if(cfg&&token){paint('pending','Modificări în așteptare','Modificările sunt salvate local și vor fi sincronizate automat.');schedule(60)}else paint('local','Conectează calendarul familiei')}
window.birthdaySync={beforeWrite(){if(busy&&!applying&&!allowMutation)throw Error('Sincronizarea este în curs. Încearcă din nou peste câteva secunde.');},changed};
// Serialize mutations with the sync lock when the browser supports Web Locks.
// The submit event is cancelled immediately, before any asynchronous wait.
function wrapHandler(node,prop){const original=node[prop];node[prop]=function(e){if(prop==='onsubmit')e.preventDefault();if(localQueued)return;localQueued=true;const captured=editingSnapshot,capturedId=editing,capturedForm=editFormEpoch;const run=()=>{allowMutation=true;try{if(edit.open&&editing===capturedId&&editingSnapshot===captured&&editFormEpoch===capturedForm)return original.call(this,e)}finally{allowMutation=false;localQueued=false;schedule(pending()?60:pollDelay())}};if(navigator.locks?.request){navigator.locks.request(LOCK,{mode:'exclusive'},()=>run()).catch(()=>{localQueued=false;status('Modificarea nu a putut fi salvată.',true);schedule()})}else if(busy)queuedLocal=run;else return run()}}
wrapHandler($('edit-form'),'onsubmit');wrapHandler($('delete'),'onclick');
$('shared-open').onclick=()=>{editAccess=false;updatePanel();dlg.showModal()};
$('shared-close').onclick=()=>{if(!busy){$('shared-token').value='';dlg.close();schedule(100)}};
dlg.addEventListener('click',e=>{if(e.target!==dlg||busy)return;const r=dlg.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom){$('shared-token').value='';dlg.close();schedule(100)}});
dlg.addEventListener('close',()=>{$('shared-token').value='';schedule(100)});
$('shared-change').onclick=()=>{editAccess=true;updatePanel()};
$('shared-now').onclick=()=>sync(true);
$('shared-resolve').onclick=async()=>{if(Object.keys(conflictChoices).length!==conflicts.length)return;await sync(true,{...conflictChoices})};
$('shared-disconnect').onclick=()=>{if(busy)return;if(!confirm('Deconectezi acest dispozitiv? Copia locală și modificările nesincronizate rămân aici.'))return;clearToken();token='';clearTimeout(timer);resetConnection();conflicts=[];editAccess=false;paint('local','Calendar deconectat','Datele locale sunt păstrate.');updatePanel()};
form.onsubmit=async e=>{
 e.preventDefault();if(busy)return;let repo,t,remember;
 try{repo=targetName($('shared-repo').value);t=$('shared-token').value.trim();remember=$('shared-remember').checked;if(!t||/\s/.test(t))throw Error('Introdu un token GitHub valid.')}catch(err){paint('error','Conectare nereușită',err.message);return}
 resetConnection();busy=true;paint('busy','Se verifică accesul…');
 try{
  const branch=await verify(repo,t);let remote;
  try{remote=await fetchRemote(repo,t,branch)}catch(err){if(err.status!==404)throw err;if(getBaseline(repo))throw Error('Fișierul comun a dispărut. Nu va fi recreat automat.');if(!confirm('Fișierul comun lipsește. Creezi un fișier nou în acest depozit privat?'))return;await putRemote(repo,t,branch,{app:'aniversari-shared',version:3,people:[],deleted:[]},null);remote=await fetchRemote(repo,t,branch)}
  if((!cfg||cfg.repo.toLowerCase()!==repo.toLowerCase()||!getBaseline(repo))&&records.length&&!confirm('Conectezi acest calendar la '+repo+'? Cele '+records.length+' aniversări locale vor fi combinate cu cele din depozitul privat.'))return;
  try{writeJSON(CONFIG,{repo});}catch(err){throw Error('Browserul nu poate salva configurația. Activează stocarea locală.')}
  cfg={repo};token=t;authPaused=false;const kept=storeToken(t,remember);if(!kept)status('Accesul rămâne doar în această sesiune.',true);$('shared-token').value='';editAccess=false;conflicts=[];conflictChoices={};backoff=0;updatePanel();
 }catch(err){paint('error','Conectare nereușită',err.message);return}
 finally{busy=false;$('shared-connect').disabled=false;$('shared-now').disabled=!token;$('shared-change').disabled=false;$('shared-disconnect').disabled=false;if(state==='busy')paint('local','Conectează calendarul familiei')}
 await sync(true);
};
window.addEventListener('online',()=>schedule(60));window.addEventListener('offline',()=>{if(cfg&&token)paint('pending','Offline · date locale')});
window.addEventListener('focus',()=>schedule(60));
document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule(60);else clearTimeout(timer)});
edit.addEventListener('close',()=>schedule(60));backup.addEventListener('close',()=>schedule(60));
window.addEventListener('storage',e=>{if(e.key===KEY||e.key===BASE){if(!busy&&!applying&&cfg&&token){paint(pending()?'pending':'synced',pending()?'Modificări în așteptare':'Calendar sincronizat');schedule(800)}}else if(e.key===TOKEN&&e.newValue===null&&!getToken()){token='';paint('local','Calendar deconectat');updatePanel()}else if(e.key===CONFIG){const newCfg=readJSON(CONFIG);if(newCfg?.repo!==cfg?.repo){token='';cfg=newCfg;resetConnection();paint('local','Reconectează calendarul');updatePanel()}}});
if(cfg&&token){paint('pending',pending()?'Modificări în așteptare':'Se verifică calendarul…');schedule(60)}else paint('local',cfg?'Reconectează calendarul':'Conectează calendarul familiei');
})();
