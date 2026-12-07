'use strict';
const app = document.querySelector('#app');
const modal = document.querySelector('#modal');
const state = {page:'library', path:'', entries:[], selected:null, filter:'', system:null, account:null, authMode:'login', accountBusy:false, accountTimer:null, searchId:null, groups:[], searchQuery:'', searchDone:false, jobs:[], player:null, view:'grid', searchTimer:null, jobTimer:null, transferTimer:null, generation:0, transfers:[], transferSort:'newest', transferFilter:'all', transferSeen:new Map(), downloadBatches:new Map(), transferInitialized:false, transferEpoch:0, treeOpen:new Map(), searchNodes:new Map(), cancellingFolders:new Set(), history:[], historyFilter:'all', preferences:{delete_inbox_after_import:false}, musicAiEpoch:0, musicAiTimer:null, musicAiPollingEpoch:null, musicAiTasks:[], musicAiConfigured:null, musicAiBusy:false, musicAiRequest:'', musicAiSubmitError:''};
Object.assign(state,{searchEpoch:0,searchPhase:'',searchSort:'speed',searchFormat:'all',searchSlots:false,searchFilter:'',searchLimit:25,searchRevision:null,searchError:null,searchSnapshot:null,searchVersion:0,searchReceivedFiles:0,searchFinishWaitStarted:null,searchMode:'standard',searchSubmittedMode:'standard',searchReported:{files:0,replies:0,locked:0},searchStartedAt:null,searchLimitReached:false,searchWaitingSnapshot:false});
const paths = {
 disc:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M5.6 8a7 7 0 0 1 2.7-2.5M18.4 16a7 7 0 0 1-2.7 2.5"/>',
 folder:'<path d="M3 7V5a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
 inbox:'<path d="M4 4h16l2 13v3H2v-3Z"/><path d="M2 15h6l2 3h4l2-3h6M12 3v9m-3-3 3 3 3-3"/>',
 search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
 upload:'<path d="M12 16V3m-5 5 5-5 5 5M4 17v4h16v-4"/>',
 download:'<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',
 jobs:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="m8 9 2 2 4-4M8 16h8"/>',
 history:'<path d="M3 11a9 9 0 1 1 2 7M3 4v7h7m2-4v6l4 2"/>',
 settings:'<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3" fill="currentColor" stroke="none"/><circle cx="16" cy="17" r="3" fill="currentColor" stroke="none"/>',
 music:'<path d="M9 18V5l11-2v13M9 8l11-2"/><ellipse cx="6" cy="18" rx="3" ry="3"/><ellipse cx="17" cy="16" rx="3" ry="3"/>',
 play:'<path d="m8 4 13 8-13 8Z"/>', plus:'<path d="M12 5v14M5 12h14"/>',
 arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>', check:'<path d="m5 12 4 4L20 5"/>',
 close:'<path d="m6 6 12 12M6 18 18 6"/>', grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
 list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.1M3 12h.1M3 18h.1"/>',
 refresh:'<path d="M20 7a8 8 0 1 0 1 7M20 2v6h-6"/>',
 edit:'<path d="m15 4 5 5M4 20l5-1L21 7a2 2 0 0 0-5-5L4 14Z"/>',
 move:'<path d="M12 3v18M3 12h18m-12-6 3-3 3 3m-6 12 3 3 3-3M6 9l-3 3 3 3m12-6 3 3-3 3"/>',
 shield:'<path d="m12 3 8 3v7c0 5-8 9-8 9s-8-4-8-9V6Z"/><path d="m8 12 3 3 5-6"/>',
 external:'<path d="M14 3h7v7m0-7L10 14M10 3H3v18h18v-7"/>',
 logout:'<path d="M9 3H3v18h6m5-15 6 6-6 6M7 12h13"/>',
 trash:'<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>',
 file:'<path d="M5 3h9l5 5v13H5Zm9 0v6h5M8 14h8M8 17h5"/>'
};
const icon = name => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${paths[name] || paths.file}</svg>`;
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const size = bytes => bytes == null ? '—' : bytes < 1024 ? `${bytes} B` : bytes < 1048576 ? `${(bytes/1024).toFixed(0)} KB` : bytes < 1073741824 ? `${(bytes/1048576).toFixed(1)} MB` : `${(bytes/1073741824).toFixed(1)} GB`;
const date = value => new Date(value*1000).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const color = name => [...name].reduce((n,c)=>n+c.charCodeAt(0),0)%5;
const join = (a,b) => a && a !== '.' ? `${a}/${b}` : b;
const basename = path => path.split(/[\\/]/).pop();
const parentPath = path => path.split('/').slice(0,-1).join('/');
const root = () => state.page === 'inbox' ? 'inbox' : 'library';
const query = values => new URLSearchParams(values).toString();
const mediaURL = (path, r=root()) => `/api/media?${query({root:r,path})}`;
const canDownloadLibraryItem = entry => state.page==='library' && Boolean(entry?.directory || entry?.audio);
function downloadLibraryItem(entry){
 if(!canDownloadLibraryItem(entry))return;
 const link=document.createElement('a');
 link.href=`/api/library/download?${query({path:entry.path})}`;
 link.download=entry.name+(entry.directory?'.zip':'');
 document.body.append(link);link.click();link.remove();
}
const themes={current:'Original',light:'Light',dark:'Dark',gruvbox:'Gruvbox',mocha:'Catppuccin Mocha'};
function themePicker(){return `<label class="theme-picker"><span class="visually-hidden">Theme</span><select aria-label="Theme" data-theme-picker>${Object.entries(themes).map(([id,label])=>`<option value="${id}" ${document.documentElement.dataset.theme===id?'selected':''}>${label}</option>`).join('')}</select></label>`;}
let toastTimeout;
function toast(message,error=false){const el=document.querySelector('#toast');el.textContent=message;el.className=`visible${error?' error':''}`;clearTimeout(toastTimeout);toastTimeout=setTimeout(()=>el.className='',6500);}
async function api(url, options={}) {
 const response=await fetch(`/api${url}`,{...options,headers:{'Content-Type':'application/json','X-Requested-With':'meandmymusic',...options.headers},body:options.body===undefined?undefined:JSON.stringify(options.body)});
 const data=await response.json().catch(()=>({detail:`HTTP error ${response.status}`}));
 if(!response.ok){if(response.status===401 && url!=='/login')showLogin();const error=new Error(typeof data.detail==='string'?data.detail:JSON.stringify(data.detail));error.connection=data.error;throw error;}
 return data;
}
function brand(){return `<div class="brand"><div class="brand-mark">${icon('disc')}</div><div class="brand-type">me&my<span>MUSIC MANAGER</span></div></div>`;}
function showLogin(){
 invalidateSearch();state.searchPhase='';state.searchError=null;state.searchRevision=null;state.searchSnapshot=null;
 stopFileSearch();state.fileSearch=null;state.fileSearchError=null;
 clearTimeout(state.libraryTimeTimer);state.libraryTimeEpoch=(state.libraryTimeEpoch||0)+1;state.libraryStats=null;
 if(state.drag)finishDrag(false);
 clearInterval(state.searchTimer);clearInterval(state.jobTimer);clearInterval(state.transferTimer);clearInterval(state.accountTimer);clearTimeout(state.musicAiTimer);state.musicAiTimer=null;state.musicAiEpoch++;if(state.upload){state.upload.cancelled=true;state.upload.xhr?.abort();}clearSystemDrop();state.transferInitialized=false;state.transferSeen.clear();state.downloadBatches.clear();state.transfers=[];state.groups=[];state.searchId=null;state.searchDone=false;state.jobs=[];state.account=null;document.querySelector('#download-notices')?.remove();if(modal.open)modal.close();
 app.innerHTML=`<main class="login-screen"><div class="login-theme">${themePicker()}</div><form class="login-form" id="login-form">${brand()}<h1>Open your library</h1><label for="password">Password</label><input id="password" name="password" type="password" autocomplete="current-password" required autofocus><button class="primary" type="submit">Sign in ${icon('arrow')}</button><p class="login-error" id="login-error" role="alert"></p></form></main>`;
}
function shell(){
 state.preferenceEdited=false;
 app.innerHTML=`<div class="shell"><aside class="sidebar">${brand()}<nav class="nav" aria-label="Navigation">${[['library','folder','Library'],['inbox','inbox','Inbox'],['soulseek','search','Soulseek'],['music-ai','disc','Music assistant'],['transfers','download','Downloads'],['jobs','jobs','Tasks'],['history','history','History'],['settings','settings','Settings']].map(([id,i,title])=>`<button data-nav="${id}">${icon(i)}${title}</button>`).join('')}</nav><div class="sidebar-bottom"><span class="version">me&my music · 0.8</span></div></aside><main class="main"><div id="content"></div></main></div><div id="player-slot"></div>`;
 navigate(state.page);
 api('/system').then(system=>{if(!document.querySelector('.shell'))return;state.system=system;updateStatus();if(state.page==='settings')renderSettings();clearInterval(state.transferTimer);if(system.slskd_configured||system.slskd){loadTransfers().catch(()=>{});state.transferTimer=setInterval(()=>loadTransfers().catch(()=>{}),4000);}}).catch(error=>toast(error.message,true));
 api('/preferences').then(value=>{if(!document.querySelector('.shell')||state.preferenceEdited)return;state.preferences=value;const checkbox=document.querySelector('#delete-inbox-after-import');if(checkbox)checkbox.checked=value.delete_inbox_after_import;}).catch(error=>toast(error.message,true));
 refreshAccount().catch(()=>{});clearInterval(state.accountTimer);state.accountTimer=setInterval(()=>refreshAccount(false).catch(()=>{}),10000);
}
function updateStatus(){const el=document.querySelector('#slskd-status');if(el)el.innerHTML=`<i class="dot${state.account?.logged_in?'':' off'}"></i> ${state.account?.logged_in?'Soulseek connected':state.system?.slskd?'Soulseek offline':'slskd unavailable'}`;}
async function refreshAccount(render=true){
 if(state.accountBusy)return;
 state.account=await api('/soulseek/auth/status');updateStatus();
 if(state.page==='settings'&&(render||!document.querySelector('#soulseek-account-form')?.contains(document.activeElement)))renderAccountPanel();
}
function heading(number,title,subtitle,actions=''){const titles={'01':'Library','02':'Inbox','03':'Soulseek','04':'Downloads','05':'Tasks','06':'History','07':'Settings'};return `<section class="page-heading"><h1>${titles[number]||title}</h1>${actions?`<div class="heading-actions">${actions}</div>`:''}</section>`;}
async function navigate(page,refreshTime=false){
 stopFileSearch();state.fileSearch=null;state.fileSearchError=null;
 clearTimeout(state.libraryTimeTimer);state.libraryTimeEpoch=(state.libraryTimeEpoch||0)+1;
 rememberTree('search');rememberTree('transfers');state.generation++;const generation=state.generation;
 clearInterval(state.jobTimer);
 clearTimeout(state.musicAiTimer);state.musicAiTimer=null;state.musicAiEpoch++;
 if(state.page!==page){state.path='';state.selected=null;state.filter='';}
 state.page=page;
 document.querySelectorAll('[data-nav]').forEach(button=>button.classList.toggle('active',button.dataset.nav===page));
 const content=document.querySelector('#content');content.innerHTML='<div class="loading"><span class="spinner"></span>Loading…</div>';
 try{
  if(page==='library'||page==='inbox')await loadFiles(refreshTime);
  else if(page==='soulseek')renderSoulseek();
  else if(page==='transfers'){renderTransfers();await loadTransfers();}
  else if(page==='jobs'){await loadJobs();state.jobTimer=setInterval(()=>loadJobs().catch(()=>{}),2500);}
  else if(page==='music-ai')await loadMusicAi();
  else if(page==='history')await loadHistory();
  else if(page==='settings')renderSettings();
 }catch(error){if(generation===state.generation && document.querySelector('#content'))content.innerHTML=`<div class="error-box">${esc(error.message)}<br><button class="small" data-action="reload">${icon('refresh')} Retry</button></div>`;}
}
const musicAiPhaseNames={queued:'Queued',start:'Starting',starting:'Starting',intent:'Identifying album',artist:'Artist albums',release:'Finding album',sources:'Finding sources',source:'Choosing source',queuing:'Queuing download',downloading:'Downloading',downloaded:'Download complete',inbox:'Checking Inbox',matched:'Matching album',preview:'Preparing import',reviewed:'Ready to resume',applying:'Importing',importing:'Importing',done:'Complete',needs_review:'Needs review',waiting:'Waiting',superseded:'Superseded',failed:'Failed'};
function musicAiActive(task){return !['done','failed','needs_review','waiting','superseded'].includes(task.status);}
function renderMusicAi(){
 const content=document.querySelector('#content');if(!content||state.page!=='music-ai')return;
 const oldInput=document.querySelector('#music-ai-request'),hadFocus=oldInput===document.activeElement,selection=hadFocus?[oldInput.selectionStart,oldInput.selectionEnd]:null;if(oldInput)state.musicAiRequest=oldInput.value;
 const unavailable=state.musicAiConfigured===false;
 const model=state.musicAiModelState||'unavailable';
 const modelLabel={sleeping:'Model unloaded',loading:'Loading model…',ready:'Model ready',unavailable:'Model unavailable'}[model]||'Model unavailable';
 const rows=state.musicAiTasks.map(task=>{
  const artist=task.intent?.artist||task.release?.artist,album=task.intent?.album||task.release?.title;
  const transfer=task.transfer||{},progress=Number(transfer.total_bytes)>0?Math.min(100,Math.round(Number(transfer.bytes||0)*100/Number(transfer.total_bytes))):0;
  const result=task.result||{};
  return `<article class="music-ai-task"><div class="music-ai-task-heading"><strong>${esc(task.request||'Music request')}</strong><span class="badge">${esc(musicAiPhaseNames[task.status]||musicAiPhaseNames[task.phase]||task.status||'Queued')}</span></div>
   ${artist||album?`<p class="music-ai-album">${esc([artist,album].filter(Boolean).join(' — '))}</p>`:''}
   ${task.batch?`<p class="muted">${esc(String(task.batch.completed||0))} of ${esc(String(task.batch.total||0))} albums imported${task.batch.needs_review?` · ${esc(String(task.batch.needs_review))} need review`:''}</p><ul>${(task.batch.items||[]).map(item=>`<li>${esc(item.album||'Album')} · ${esc(musicAiPhaseNames[item.status]||musicAiPhaseNames[item.phase]||item.status||'Queued')}${item.transfer?.total_bytes?` · ${esc(size(item.transfer.bytes||0))} / ${esc(size(item.transfer.total_bytes))}`:''}${item.error?`<p class="music-ai-error">${esc(item.error)}</p>`:''}</li>`).join('')}</ul>`:''}
   ${task.source?.username?`<p class="muted">Source: ${esc(task.source.username)}${task.source.directory?` · ${esc(task.source.directory)}`:''}</p>`:''}
   ${transfer.total_bytes||transfer.files?`<div class="music-ai-progress"><progress max="100" value="${progress}"></progress><span>${esc(String(transfer.files||0))} files · ${esc(size(transfer.bytes||0))}${transfer.total_bytes?` / ${esc(size(transfer.total_bytes))}`:''}</span></div>`:''}
   ${result.artist||result.album?`<p class="muted">Imported: ${esc([result.artist,result.album].filter(Boolean).join(' — '))}${result.files?` · ${esc(String(result.files))} files`:''}</p>`:''}
   ${result.destinations?.length?`<p class="muted">Library: ${esc(result.destinations.join(', '))}</p>`:''}
   ${task.inbox?`<button class="small" data-nav="inbox">Open Inbox</button>`:''}
   ${task.error?`<p class="music-ai-error" role="alert">${esc(task.error)}</p>`:''}
   ${['needs_review','waiting'].includes(task.status)?`<button class="small" data-music-ai-resume="${esc(task.id)}" ${state.musicAiBusy?'disabled':''}>${task.status==='needs_review'?'Retry':'Continue'}</button>`:''}
  </article>`;
 }).join('');
 content.innerHTML=`${heading('','Music assistant')}<section class="music-ai-panel"><div class="music-ai-model"><span class="dot${model==='ready'?'':' off'}"></span>${esc(modelLabel)}</div>${model==='loading'?'<p class="muted">Starting the model may take a minute.</p>':''}${unavailable?'<p class="music-ai-unavailable">Music assistant is not configured.</p>':`<form id="music-ai-form" class="music-ai-form"><label for="music-ai-request">Artist or album</label><textarea id="music-ai-request" name="request" maxlength="2000" required placeholder="Artist or album">${esc(state.musicAiRequest)}</textarea><p class="muted">Find one FLAC album or the available albums by an artist, then match and import. Inbox originals are kept.</p><button class="primary" type="submit" ${state.musicAiBusy?'disabled':''}>Find and import ${icon('arrow')}</button><p id="music-ai-error" class="music-ai-error" role="alert">${esc(state.musicAiSubmitError)}</p></form>`}${state.musicAiLoadError?`<p class="music-ai-error" role="alert">${esc(state.musicAiLoadError)}</p>`:''}</section><section class="music-ai-tasks"><h2>Requests</h2>${rows||'<p class="empty">No requests yet.</p>'}</section>`;
 if(hadFocus){const input=document.querySelector('#music-ai-request');input?.focus();if(selection)input?.setSelectionRange(...selection);}
}
async function loadMusicAi(){
 if(state.page!=='music-ai')return;
 const epoch=state.musicAiEpoch;
 if(state.musicAiPollingEpoch===epoch)return;
 clearTimeout(state.musicAiTimer);state.musicAiTimer=null;state.musicAiPollingEpoch=epoch;
 try{
  const data=await api('/music-ai');if(epoch!==state.musicAiEpoch||state.page!=='music-ai')return;
  state.musicAiLoadError='';state.musicAiConfigured=data.configured===true;state.musicAiModelState=data.model_state||'unavailable';state.musicAiTasks=Array.isArray(data.tasks)?data.tasks:[];renderMusicAi();
 }catch(error){
  if(epoch!==state.musicAiEpoch||state.page!=='music-ai')return;
   state.musicAiLoadError=error.message;state.musicAiModelState='unavailable';state.musicAiTasks=state.musicAiTasks||[];renderMusicAi();
 }finally{
  if(state.musicAiPollingEpoch===epoch)state.musicAiPollingEpoch=null;
  if(epoch===state.musicAiEpoch&&state.page==='music-ai'&&!state.musicAiTimer)state.musicAiTimer=setTimeout(()=>loadMusicAi(),3000);
 }
}
function stopFileSearch(){
 clearTimeout(state.fileSearchTimer);state.fileSearchEpoch=(state.fileSearchEpoch||0)+1;
 state.fileSearchAbort?.abort();state.fileSearchAbort=null;state.fileSearchBusy=false;state.fileSearchMoreBusy=false;
}
function fileRequestURL(page,path,term,offset=0){
 return page==='library'&&term?`/library/search?${query({q:term,offset})}`:`/files?${query({root:page,path})}`;
}
async function loadFiles(refreshTime=false){
 stopFileSearch();state.fileSearchError=null;
 const page=state.page,path=state.path,term=page==='library'?state.filter.trim():'',epoch=state.fileSearchEpoch;
 const controller=state.fileSearchAbort=new AbortController();
 try{
  const data=await api(fileRequestURL(page,path,term),{signal:controller.signal});
  if(epoch!==state.fileSearchEpoch||state.page!==page||state.path!==path)return;
  state.entries=data.entries;state.fileSearch=term?data:null;
  if(!term)state.path=data.path==='.'?'':data.path;
  state.selected=state.selected?state.entries.find(e=>e.path===state.selected.path)||null:null;
  renderFiles();
  if(page==='library')loadLibraryTime(refreshTime);else clearTimeout(state.libraryTimeTimer);
 }catch(error){if(error.name!=='AbortError')throw error;}
}
function scheduleLibrarySearch(){
 if(state.page!=='library')return;
 stopFileSearch();state.fileSearchError=null;state.fileSearch=null;state.selected=null;state.fileSearchBusy=true;
 renderFileLocation();document.querySelector('.browser').dataset.dropPath=state.path;
 renderFileActions();renderInspector();renderFileList();
 state.fileSearchTimer=setTimeout(()=>runLibrarySearch(),250);
}
async function runLibrarySearch(append=false){
 if(state.page!=='library')return;
 const offset=append?state.fileSearch?.next_offset:0;if(append&&offset==null)return;
 stopFileSearch();const epoch=state.fileSearchEpoch,page=state.page,path=state.path,term=state.filter.trim();
 const controller=state.fileSearchAbort=new AbortController();
 state.fileSearchError=null;state.fileSearchBusy=!append;state.fileSearchMoreBusy=append;
 renderFileList();
 try{
  const data=await api(fileRequestURL(page,path,term,offset),{signal:controller.signal});
  if(epoch!==state.fileSearchEpoch||state.page!==page||state.path!==path||state.filter.trim()!==term)return;
  state.entries=append?[...new Map([...state.entries,...data.entries].map(entry=>[entry.path,entry])).values()]:data.entries;
  state.fileSearch=term?data:null;state.fileSearchBusy=false;state.fileSearchMoreBusy=false;
  state.selected=state.selected?state.entries.find(entry=>entry.path===state.selected.path)||null:null;
  if(state.drag)renderFiles();else{renderFileList();renderFileActions();renderInspector();}
 }catch(error){
  if(error.name==='AbortError'||epoch!==state.fileSearchEpoch)return;
  state.fileSearchBusy=false;state.fileSearchMoreBusy=false;state.fileSearchError=error.message;
  if(!append){state.entries=[];state.selected=null;renderFileActions();renderInspector();}
  renderFileList();
 }
}
function fileSummary(){
 if(state.fileSearchBusy)return state.filter.trim()?'Searching Library…':'Loading…';
 return `${state.entries.length} ${state.page==='library'&&state.filter.trim()?'results':'items'}`;
}
function searchParent(entry){
 return state.page==='library'&&state.filter.trim()?`<span class="result-path">${esc(join('Library',parentPath(entry.path)))}</span>`:'';
}
function libraryDuration(seconds){
 const total=Math.max(0,Math.round(seconds)),hours=Math.floor(total/3600),minutes=Math.floor(total%3600/60),remaining=total%60;
 return hours?`${hours.toLocaleString('en-GB')} h ${minutes} min`:`${minutes} min${remaining?' '+remaining+' sec':''}`;
}
function libraryTimeShell(){
 return ' <span class="library-heading-time">(<span id="library-time-value" aria-live="polite">…</span>)</span>';
}
async function loadLibraryTime(refresh=false){
 clearTimeout(state.libraryTimeTimer);
 if(state.page!=='library'||!document.querySelector('#library-time-value'))return;
 const epoch=state.libraryTimeEpoch=(state.libraryTimeEpoch||0)+1;
 try{
  const result=await api(refresh?'/library/stats/refresh':'/library/stats',refresh?{method:'POST'}:{});
  if(state.libraryTimeEpoch!==epoch||state.page!=='library')return;
  state.libraryStats=result;renderLibraryTime();
  if(result.scanning)state.libraryTimeTimer=setTimeout(()=>loadLibraryTime(),1000);
 }catch(error){
  if(state.libraryTimeEpoch!==epoch)return;
  const value=document.querySelector('#library-time-value');
  if(value){value.textContent='Unavailable';value.title=error.message;}
 }
}
function renderLibraryTime(){
 const value=document.querySelector('#library-time-value');if(!value)return;
 const data=state.libraryStats;
 value.textContent=data?.ready?libraryDuration(data.duration):data?.error?'Unavailable':'…';
 value.title=data?.error||'';
}
function renderFiles(){
 const inbox=state.page==='inbox';
 if(state.drag&&document.querySelector('#file-list')){
  // Retain the native drag source until drop, even while browsing other folders.
  const original=document.querySelector('#file-list');original.classList.add('drag-preserved');
  if(!document.querySelector('#drag-file-list')){const layer=document.createElement('div');layer.id='drag-file-list';original.after(layer);}
  renderFileLocation();document.querySelector('.browser').dataset.dropPath=state.path;
  const filter=document.querySelector('#file-filter');if(filter)filter.value=state.filter;
  renderFileList();return;
 }
 document.querySelector('#content').innerHTML=heading(inbox?'02':'01','','',`<button data-action="reload" class="icon-button" aria-label="Refresh" title="Refresh">${icon('refresh')}</button><button class="primary" data-action="new-folder">${icon('plus')} New folder</button><details class="upload-menu"><summary>${icon('upload')}Upload</summary><div><button data-action="upload-files">Files</button><button data-action="upload-folder">Folder</button></div></details>${inbox?`<button data-action="match-all">${icon('disc')}Match all</button>`:''}`)+
 `<input type="file" id="upload-files-input" multiple hidden><input type="file" id="upload-folder-input" webkitdirectory multiple hidden><div class="workspace${state.selected?' has-selection':''}"><section class="browser" data-drop-path="${esc(state.path)}"><div class="browser-toolbar"></div><div class="file-toolbar"><div class="file-actions" id="file-actions"></div>${inbox?'':`<input type="search" class="filter-input" id="file-filter" aria-label="Search Library" placeholder="Search Library…" maxlength="300" value="${esc(state.filter)}">`}</div><div id="file-list"></div><div class="footer-line"><span id="file-summary">${fileSummary()}</span><span>Drop files or folders to upload · Drag items to move</span></div></section><aside class="inspector" id="inspector" aria-label="File details"></aside></div>`;
 if(!inbox){document.querySelector('.page-heading h1').insertAdjacentHTML('beforeend',libraryTimeShell());renderLibraryTime();}
 renderFileLocation();renderFileActions();renderFileList();renderInspector();
}
function renderFileLocation(){
 const toolbar=document.querySelector('.browser>.browser-toolbar');if(!toolbar)return;
 toolbar.hidden=!state.path;
 toolbar.innerHTML=state.path?`<div class="breadcrumbs">${breadcrumbs()}</div>${state.page==='library'?`<button class="small" data-action="download-current-folder">${icon('download')}Download folder</button>`:''}`:'';
}
function renderFileActions(){
 const el=document.querySelector('#file-actions');if(!el)return;const disabled=state.selected?'':'disabled';
 el.innerHTML=`<button class="small" data-action="rename" ${disabled}>${icon('edit')}Rename</button><button class="small" data-action="move" ${disabled}>${icon('move')}Move</button><button class="small danger" data-action="delete" ${disabled}>${icon('trash')}Delete</button>${root()==='inbox'?`<button class="small" data-action="match" ${state.selected?.directory?'':'disabled'}>${icon('disc')}Match album</button><button class="small" data-action="add-to-library" ${state.selected?.directory?'':'disabled'}>${icon('inbox')}Add to Library</button>`:''}${state.page==='library'? `<button class="small" data-action="download-library" ${canDownloadLibraryItem(state.selected)?'':'disabled'}>${icon('download')}${state.selected?.directory?'Download ZIP':'Download'}</button>`:''}<span class="selection-name">${esc(state.selected?.name||'Select an item')}</span>`;
}
function breadcrumbs(){
 const chunks=state.path?state.path.split('/'):[];
 return `<button class="quiet" data-path="" data-drop-path="">${icon(root()==='inbox'?'inbox':'folder')}${root()==='inbox'?'Inbox':'Library'}</button>`+chunks.map((part,i)=>`<span>/</span><button class="quiet" data-path="${esc(chunks.slice(0,i+1).join('/'))}" data-drop-path="${esc(chunks.slice(0,i+1).join('/'))}">${esc(part)}</button>`).join('');
}
function processingBadges(entry){
 if(root()!=='inbox'||!entry.processing)return '';
 const status=entry.processing,labels=[];
 if(status.imported)labels.push(`<span class="badge processing-imported">${icon('check')}Imported</span>`);
 else if(status.imported_files)labels.push(`<span class="badge processing-imported">Imported ${status.imported_files}/${status.audio_files}</span>`);
 if(status.match==='matched')labels.push('<span class="badge processing-matched">Matched</span>');
 else if(status.match==='partial')labels.push(`<span class="badge processing-matched">Matched ${status.matched_files}/${status.audio_files}</span>`);
 else if(status.match==='review'&&!status.imported)labels.push('<span class="badge warm">Needs review</span>');
 else if(status.match==='none'&&!status.imported)labels.push('<span class="badge">No match</span>');
 return labels.length?`<span class="processing-badges">${labels.join('')}</span>`:'';
}
function renderFileList(){
 const entries=state.entries,searching=state.page==='library'&&Boolean(state.filter.trim());
 const dirs=entries.filter(e=>e.directory), files=entries.filter(e=>!e.directory);
 const el=document.querySelector(state.drag&&document.querySelector('#drag-file-list')?'#drag-file-list':'#file-list');if(!el)return;
 const summary=document.querySelector('#file-summary');if(summary)summary.textContent=fileSummary();
 if(state.fileSearchBusy){el.innerHTML=`<div class="loading"><span class="spinner"></span>${searching?'Searching Library…':'Loading…'}</div>`;return;}
 if(state.fileSearchError&&!entries.length){el.innerHTML=`<div class="error-box">${esc(state.fileSearchError)} <button class="small" data-action="retry-library-search">Retry</button></div>`;return;}

 if(!entries.length){el.innerHTML=`<div class="empty">${icon(searching?'search':root()==='inbox'?'inbox':'folder')}<h3>${searching?'No results':root()==='inbox'?'Inbox is empty':'Library is empty'}</h3><p>${searching?(state.fileSearch?.unreadable_folders?'Some folders could not be read. Check Library permissions.':'Try another name.'):root()==='inbox'?'Download music from Soulseek or add an album to the Inbox folder.':'Add music to the Library folder or import an album from Inbox.'}</p>${!searching?`<button class="primary" data-nav="${root()==='inbox'?'soulseek':'inbox'}">${icon(root()==='inbox'?'search':'inbox')}${root()==='inbox'?'Search Soulseek':'Open Inbox'}</button>`:''}</div>`;return;}
 let html='';
 if(dirs.length){html=`<div class="section-heading"><h2>Folders <span> / ${dirs.length}</span></h2><div class="view-switch"><button class="${state.view==='grid'?'active':''}" data-action="view-grid" aria-label="Grid">${icon('grid')}</button><button class="${state.view==='list'?'active':''}" data-action="view-list" aria-label="List">${icon('list')}</button></div></div>`;
  if(state.view==='grid')html+=`<div class="folder-grid">${dirs.map(entry=>`<button class="folder-card ${state.selected?.path===entry.path?'selected':''}" draggable="true" data-select="${esc(entry.path)}" data-drop-path="${esc(entry.path)}" title="Click to select, double-click to open"><div class="folder-art color-${color(entry.name)}">${icon('folder')}</div>${state.selected?.path===entry.path?`<span class="selected-mark">${icon('check')}</span>`:''}<div class="folder-name">${esc(entry.name)}</div>${processingBadges(entry)}<div class="folder-meta">${searchParent(entry)}Folder · ${date(entry.modified)}</div></button>`).join('')}</div>`;
  else html+=fileTable(dirs);
 }
 if(files.length)html+=`<div class="section-heading"><h2>Files <span> / ${files.length}</span></h2></div>${fileTable(files)}`;
 if(state.page==='library'&&state.filter.trim()){
  html=`<p class="library-search-summary">Files and folders across Library${state.fileSearch?.unreadable_folders?' · Some folders could not be read':''}</p>`+html;
  if(state.fileSearchError)html+=`<p class="error-box">${esc(state.fileSearchError)}</p>`;
  if(state.fileSearch?.next_offset!=null)html+=`<button class="small search-more" data-action="more-library-results" ${state.fileSearchMoreBusy?'disabled':''}>${state.fileSearchMoreBusy?'Loading…':'Load more results'}</button>`;
 }
 el.innerHTML=html;
}
function fileTable(entries){return `<div class="table-wrap"><table><thead><tr><th>Name</th><th>Format</th><th>Size</th><th></th></tr></thead><tbody>${entries.map(entry=>`<tr class="file-row ${state.selected?.path===entry.path?'selected':''}" draggable="true" data-select="${esc(entry.path)}" ${entry.directory?`data-drop-path="${esc(entry.path)}"`:""} tabindex="0"><td><div class="file-title">${icon(entry.directory?'folder':entry.audio?'music':'file')}<div>${esc(entry.name)}${processingBadges(entry)}${searchParent(entry)}<small>${date(entry.modified)}</small></div></div></td><td><span class="badge">${entry.directory?'FOLDER':esc(entry.name.split('.').pop().toUpperCase())}</span></td><td class="muted">${size(entry.size)}</td><td>${entry.directory?`<button class="quiet icon-button" data-open="${esc(entry.path)}" aria-label="Open folder">${icon('arrow')}</button>`:entry.audio?`<button class="quiet icon-button" data-play="${esc(entry.path)}" aria-label="Play">${icon('play')}</button>`:''}</td></tr>`).join('')}</tbody></table></div>`;}
function renderInspector(){
 const el=document.querySelector('#inspector');if(!el)return;const entry=state.selected;
 document.querySelector('.workspace')?.classList.toggle('has-selection',Boolean(entry));if(!entry){el.innerHTML='';return;}
 el.innerHTML=`<div class="inspector-header"><span>Details</span><button class="quiet icon-button" data-action="deselect" aria-label="Close details">${icon('close')}</button></div><div class="inspector-body"><h3>${esc(entry.name)}</h3>${processingBadges(entry)}<div class="detail-row"><span>Type</span><strong>${entry.directory?'Folder':entry.audio?'Audio':'File'}</strong></div><div class="detail-row"><span>Modified</span><strong>${date(entry.modified)}</strong></div>${state.page==='library'&&state.filter.trim()?`<p class="result-path">${esc(join('Library',entry.path))}</p><button class="small" data-action="open-containing-folder">${icon('folder')}Open containing folder</button>`:''}${!entry.directory?`<div class="detail-row"><span>Size</span><strong>${size(entry.size)}</strong></div>`:''}<div id="audio-metadata"></div>${entry.audio?`<button data-play="${esc(entry.path)}">${icon('play')}Play</button>`:''}${canDownloadLibraryItem(entry)?`<button data-action="download-library">${icon('download')}${entry.directory?'Download ZIP':'Download'}</button>`:''}</div>`;
 if(entry.audio){const selected=entry.path;api(`/metadata?${query({root:root(),path:entry.path})}`).then(tags=>{if(state.selected?.path!==selected)return;const metadata=document.querySelector('#audio-metadata');if(metadata)metadata.innerHTML=[['Artist',tags.artist],['Album',tags.album],['Duration',tags.duration?`${Math.floor(tags.duration/60)}:${String(tags.duration%60).padStart(2,'0')}`:''],['Bitrate',tags.bitrate?`${tags.bitrate} kbps`:'']].filter(([,value])=>value).map(([label,value])=>`<div class="detail-row"><span>${label}</span><strong>${esc(value)}</strong></div>`).join('');}).catch(()=>{});}
}
function selectFile(path){state.selected=state.entries.find(e=>e.path===path);document.querySelectorAll('[data-select]').forEach(el=>el.classList.toggle('selected',el.dataset.select===path));renderInspector();renderFileActions();}
async function openFolder(path){state.path=path;state.selected=null;state.filter='';await loadFiles();}
function showModal(title,body,footer=''){delete modal.dataset.jobId;delete modal.dataset.upload;modal.innerHTML=`<div class="modal-header"><h2 id="modal-title">${title}</h2><button class="quiet icon-button" data-action="close-modal" aria-label="Close">${icon('close')}</button></div><div class="modal-content">${body}</div>${footer?`<div class="modal-footer">${footer}</div>`:''}`;if(!modal.open)modal.showModal();}
function fileDialog(mode){
 const entry=state.selected;
 if(mode!=='new-folder'&&!entry)return;
 if(mode==='move'){state.moveSource={...entry,root:root()};openMovePicker(state.path).catch(error=>toast(error.message,true));return;}
 const title=mode==='new-folder'?'New folder':mode==='rename'?'Rename':'Move';
 const value=mode==='new-folder'?'':mode==='rename'?entry.name:entry.path;
 showModal(title,`<form id="file-operation" data-mode="${mode}"><p class="field-help">${mode==='move'?'Select a destination folder.':mode==='rename'?'Enter a new name.':'Create a folder here.'}</p><label for="file-value">${mode==='move'?'Destination':'Name'}</label><input id="file-value" name="value" value="${esc(value)}" required autocomplete="off" maxlength="4096"><p class="field-help" id="file-operation-error" role="alert"></p></form>`,`<button data-action="close-modal">Cancel</button><button class="primary" type="submit" form="file-operation">${title}</button>`);
 modal.querySelector('input').focus();modal.querySelector('input').select();
}
function renderSoulseek(){
 rememberTree('search');
 document.querySelector('#content').innerHTML=heading('03','Soulseek','',`<span class="status-pill" id="slskd-status"></span>`)+`<section class="search-box"><form id="soulseek-form" class="search-form"><label class="visually-hidden" for="soulseek-query">Search Soulseek</label><input id="soulseek-query" name="query" placeholder="Artist, album or track…" value="${esc(state.searchQuery)}" minlength="2" maxlength="300" required><label class="search-mode-control"><span class="visually-hidden">Search mode</span><select id="soulseek-mode" name="mode" aria-label="Search mode"><option value="standard" ${state.searchMode==='standard'?'selected':''}>Standard</option><option value="extended" ${state.searchMode==='extended'?'selected':''}>Extended</option></select></label><button class="primary" type="submit" ${state.searchPhase==='starting'?'disabled':''}>${icon('search')}${state.searchPhase==='starting'?'Starting…':'Search'}</button><button type="button" data-action="stop-search" ${['starting','searching'].includes(state.searchPhase)?'':'hidden'}>Stop</button></form><p class="search-help" id="soulseek-help">${searchModeHelp()}</p></section><section class="search-tools list-toolbar" aria-label="Filter search results" ${state.searchId?'':'hidden'}><label>Filter results<input id="search-filter" type="search" placeholder="File, folder or user" value="${esc(state.searchFilter)}"></label><label>Format<select id="search-format">${['all','audio','lossless','flac','mp3','m4a','aac','ogg','opus','wav','aiff','alac','ape','wv','other'].map(value=>`<option value="${value}" ${state.searchFormat===value?'selected':''}>${value==='all'?'All formats':value==='audio'?'Audio files':value==='lossless'?'Lossless':value==='other'?'Other files':value.toUpperCase()}</option>`).join('')}</select></label><label>Sort users by<select id="search-sort">${[['speed','Available, then fastest'],['queue','Shortest queue'],['name','Username'],['files','Most files'],['size','Largest size']].map(([value,label])=>`<option value="${value}" ${state.searchSort===value?'selected':''}>${label}</option>`).join('')}</select></label><label class="search-slot-label"><input id="search-slots" type="checkbox" ${state.searchSlots?'checked':''}>Free slots only</label><button class="small quiet" data-action="clear-search-filters" ${hasSearchFilters()?'':'hidden'}>Clear filters</button></section><div id="search-status" role="status" aria-live="polite"></div><div id="search-results"></div>`;
 updateStatus();renderSearchResults();
}
function normalizeResults(responses){
 const groups=new Map(),seen=new Map();
 for(const response of Array.isArray(responses)?responses:[]){
  if(typeof response.username!=='string')continue;
  if(!seen.has(response.username))seen.set(response.username,new Set());
  for(const file of response.files||[]){
   if(typeof file.filename!=='string'||!file.filename||seen.get(response.username).has(file.filename))continue;
   seen.get(response.username).add(file.filename);
   const split=Math.max(file.filename.lastIndexOf('\\'),file.filename.lastIndexOf('/')),folder=split>=0?file.filename.slice(0,split):'';
   const key=JSON.stringify([response.username,folder]);
   if(!groups.has(key))groups.set(key,{username:response.username,folder,files:[],speed:response.uploadSpeed,queue:response.queueLength,slot:response.hasFreeUploadSlot});
   groups.get(key).files.push(file);
  }
 }
 return [...groups.values()];
}
// Remote paths are display keys only. Keep original filenames for slskd requests.
function remoteParts(filename){return String(filename||'').split(/[\\/]/).filter(Boolean);}
function remoteTree(files){
 const users=new Map();
 for(const file of files){
  if(!file.filename)continue;
  if(!users.has(file.username))users.set(file.username,{name:file.username,username:file.username,path:[],children:new Map(),direct:[],files:[],user:true});
  let node=users.get(file.username);node.files.push(file);
  const parts=remoteParts(file.filename);parts.pop();
  for(const name of parts){if(!node.children.has(name))node.children.set(name,{name,username:file.username,path:[...node.path,name],children:new Map(),direct:[],files:[]});node=node.children.get(name);node.files.push(file);}
  node.direct.push(file);
 }
 return [...users.values()];
}
function treeKey(scope,node){return JSON.stringify([scope,node.username,...node.path]);}
function rememberTree(scope){document.querySelectorAll(`[data-tree-scope="${scope}"] details[data-tree-key]`).forEach(el=>state.treeOpen.set(el.dataset.treeKey,el.open));}
function treeBranch(scope,node,depth,body,actions,meta){
 const key=treeKey(scope,node),open=state.treeOpen.has(key)?state.treeOpen.get(key):depth<2;
 return `<details class="tree-branch" data-tree-key="${esc(key)}" ${open?'open':''}><summary><span class="tree-chevron" aria-hidden="true">›</span>${icon(node.user?'download':'folder')}<span class="tree-label">${esc(node.name||'Files')}</span><span class="tree-meta">${meta}</span><span class="tree-actions">${actions}</span></summary><div class="tree-children">${body}</div></details>`;
}
const losslessFormats=new Set(['flac','wav','aiff','alac','ape','wv']);
const searchFormats=new Set([...losslessFormats,'mp3','m4a','aac','ogg','opus']);
function remoteFormat(file){
 const extension=basename(file.filename).split('.').pop().toLowerCase();
 return ({aif:'aiff'})[extension]||extension;
}
function remoteDuration(seconds){return Number.isFinite(Number(seconds))&&Number(seconds)>0?`${Math.floor(seconds/60)}:${String(Math.floor(seconds%60)).padStart(2,'0')}`:'';}
function remoteQuality(file){
 return [remoteFormat(file).toUpperCase(),remoteDuration(file.length),file.bitRate?`${file.bitRate} kbps${file.isVariableBitRate?' VBR':''}`:'',file.bitDepth?`${file.bitDepth} bit`:'',file.sampleRate?`${Number((file.sampleRate/1000).toFixed(3))} kHz`:''].filter(Boolean);
}
function searchFiles(){
 const terms=state.searchFilter.trim().toLowerCase().split(/\s+/).filter(Boolean);
 return state.groups.flatMap((group,g)=>{
  if(state.searchSlots&&group.slot!==true)return [];
  return group.files.flatMap((file,f)=>{
   const format=remoteFormat(file),text=`${group.username} ${file.filename}`.toLowerCase();
   if(!terms.every(term=>text.includes(term)))return [];
   if(state.searchFormat==='audio'?!searchFormats.has(format):state.searchFormat==='lossless'?!losslessFormats.has(format):state.searchFormat==='other'?searchFormats.has(format):state.searchFormat!=='all'&&state.searchFormat!==format)return [];
   return [{...file,username:group.username,group:g,index:f}];
  });
 });
}
function searchCount(n,label){return `${n} ${n===1?label:label==='reply'?'replies':label+'s'}`;}
function hasSearchFilters(){return Boolean(state.searchFilter.trim()||state.searchFormat!=='all'||state.searchSlots);}
function searchModeHelp(){return state.searchMode==='extended'?'Waits longer for replies and accepts more results.':'Results appear when replies have been collected.';}
function renderSearchStatus(){
 const el=document.querySelector('#search-status');if(!el)return;
 const labels={starting:'Starting search…',searching:state.searchWaitingSnapshot?'Loading results…':'Searching…',complete:'Search complete',stopped:'Stopped',error:'Search interrupted'};
 const text=labels[state.searchPhase]||'',polling=['starting','searching'].includes(state.searchPhase);
 const all=state.groups.flatMap(group=>group.files),audio=all.filter(file=>searchFormats.has(remoteFormat(file))).length;
 const reported=state.searchReported||{files:0,replies:0,locked:0};
 const counts=state.searchId?polling&&reported.files>all.length?`${reported.files} files reported · ${searchCount(reported.replies,'reply')}`:`${searchCount(audio,'audio file')} · ${searchCount(all.length-audio,'other file')} · ${searchCount(new Set(state.groups.map(g=>g.username)).size,'user')}`:'';
 const elapsed=polling&&state.searchStartedAt!=null?`${Math.max(0,Math.floor((Date.now()-state.searchStartedAt)/1000))}s elapsed`:'';
 const locked=reported.locked?`${searchCount(reported.locked,'locked file')} unavailable`:'';
 const limit=state.searchLimitReached?`<p class="search-limit-warning">Result limit reached. ${state.searchSubmittedMode==='extended'?'Try a more specific query.':'Try Extended or a more specific query.'}</p>`:'';
 el.innerHTML=(text||counts)?`<div class="search-summary">${polling?'<span class="spinner"></span>':''}<strong>${text}</strong>${counts?`<span>${counts}</span>`:''}${elapsed?`<span class="search-elapsed">${elapsed}</span>`:''}</div>${locked?`<p class="search-visible">${locked}</p>`:''}${limit}${state.searchError?`<div class="error-box"><p>${esc(state.searchError)}</p><button data-action="retry-search">${icon('refresh')}Retry</button></div>`:''}`:'';
 const stop=document.querySelector('[data-action="stop-search"]');if(stop)stop.hidden=!polling;
 const clear=document.querySelector('[data-action="clear-search-filters"]');if(clear)clear.hidden=!hasSearchFilters();
}
function renderSearchResults(){
 const el=document.querySelector('#search-results');if(!el)return;
 renderSearchStatus();
 if(!state.searchId){el.innerHTML=state.searchPhase==='starting'?'<div class="loading">Waiting for search results…</div>':`<div class="empty">${icon('search')}<h3>Search for music</h3><p>Enter an artist, album or track name.</p></div>`;return;}
 // Empty placeholders depend on completion even when no new files arrive.
 const emptyPhase=state.groups.length?'':state.searchPhase==='error'?'error':state.searchDone?'done':state.searchReported?.files>0?'collecting':'waiting';
 const signature=JSON.stringify([state.searchVersion,state.searchFilter,state.searchFormat,state.searchSlots,state.searchSort,state.searchLimit,emptyPhase]);
 // Unchanged polls must preserve native details, focus and in-progress clicks.
 if(state.searchRenderedElement===el&&state.searchRenderedSignature===signature)return;
 rememberTree('search');state.searchRenderedElement=el;state.searchRenderedSignature=signature;
 const files=searchFiles(),peers=new Map(state.groups.map(group=>[group.username,group]));
 const users=remoteTree(files).sort((a,b)=>{
  const pa=peers.get(a.username),pb=peers.get(b.username),mode=state.searchSort;
  const total=node=>node.files.reduce((sum,f)=>sum+(Number(f.size)||0),0);
  return (mode==='name'?0:mode==='files'?b.files.length-a.files.length:mode==='size'?total(b)-total(a):mode==='queue'?Number(pb.slot===true)-Number(pa.slot===true)||(pa.queue??Infinity)-(pb.queue??Infinity):Number(pb.slot===true)-Number(pa.slot===true)||(Number(pb.speed)||0)-(Number(pa.speed)||0))||a.name.localeCompare(b.name);
 });
 state.searchNodes=new Map();let id=0;
 const render=(node,depth)=>{
  const nodeId=String(id++);state.searchNodes.set(nodeId,node);
  const body=[...node.children.values()].sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true})).map(n=>render(n,depth+1)).join('')+node.direct.sort((a,b)=>a.filename.localeCompare(b.filename,undefined,{numeric:true})).map(file=>`<div class="tree-file search-file">${icon(searchFormats.has(remoteFormat(file))?'music':'file')}<span class="tree-label" title="${esc(file.filename)}">${esc(basename(file.filename))}<small>${[...remoteQuality(file),size(file.size)].map(esc).join(' · ')}</small></span><button class="quiet icon-button" data-download-file="${file.group}:${file.index}" aria-label="Download ${esc(basename(file.filename))}">${icon('download')}</button></div>`).join('');
  const peer=peers.get(node.username),formats=[...new Set(node.files.map(remoteFormat))].sort().map(f=>f.toUpperCase()).join(' / ');
  const availability=peer.slot===true?'Free slot':peer.slot===false?`Queue: ${peer.queue==null?'unknown':peer.queue}`:'Slot unknown';
  const meta=`${searchCount(node.files.length,'file')} · ${size(node.files.reduce((sum,f)=>sum+(Number(f.size)||0),0))}<small>${esc(node.user?`${availability}${peer.speed?` · ${size(peer.speed)}/s`:''}`:formats)}</small>`;
  return treeBranch('search',node,depth,body,`<button class="small primary" data-download-tree="${nodeId}" aria-label="Download ${node.user?'all results from':'folder'} ${esc(node.name)}">${icon('download')}<span>${node.user?'Download all':'Download folder'}</span></button>`,meta);
 };
 el.innerHTML=`<p class="search-visible">${searchCount(files.length,'matching file')} · ${searchCount(users.length,'user')}${users.length>state.searchLimit?` · showing ${state.searchLimit}`:''}${state.searchFilter||state.searchFormat!=='all'||state.searchSlots?' · Folder downloads include filtered files only.':''}</p>`+(users.length?`<div class="remote-tree" data-tree-scope="search">${users.slice(0,state.searchLimit).map(n=>render(n,0)).join('')}</div>${users.length>state.searchLimit?'<button class="search-more" data-action="more-search-results">Show more users</button>':''}`:`<div class="empty"><h3>${state.groups.length?'No results in this filter':emptyPhase==='error'?'Results unavailable':state.searchDone?'No results':emptyPhase==='collecting'?'Collecting results…':'Waiting for results…'}</h3><p>${state.groups.length?'Change the filters to see more files.':emptyPhase==='error'?'Retry to refresh this search.':state.searchDone?'Try fewer search terms or check your Soulseek connection.':emptyPhase==='collecting'?'Replies are arriving. The file list will appear when the search finishes.':'Users may take a few seconds to respond.'}</p></div>`);
}
function invalidateSearch(){clearTimeout(state.searchTimer);state.searchTimer=null;state.searchEpoch++;state.searchRequest=null;}
async function pollSearch(){
 const id=state.searchId,epoch=state.searchEpoch;if(!id||state.searchRequest)return;
 clearTimeout(state.searchTimer);
 const request=state.searchRequest={id,epoch};
 try{
  const data=await api(`/soulseek/searches/${id}${state.searchRevision==null?'':`?since=${encodeURIComponent(state.searchRevision)}`}`);
  if(id!==state.searchId||epoch!==state.searchEpoch)return;
  if(Array.isArray(data.responses)){
   state.searchReceivedFiles=data.responses.reduce((n,response)=>n+(Array.isArray(response.files)?response.files.length:0),0);
   const groups=normalizeResults(data.responses),snapshot=JSON.stringify(groups);if(snapshot!==state.searchSnapshot){state.groups=groups;state.searchSnapshot=snapshot;state.searchVersion++;}
  }
  state.searchRevision=data.revision??null;
  const status=String(data.search.state||'');
  const count=value=>Number.isInteger(value)&&value>=0?value:0;
  state.searchReported={files:count(data.search.fileCount),replies:count(data.search.responseCount),locked:count(data.search.lockedFileCount)};
  state.searchLimitReached=/ResponseLimitReached|FileLimitReached/i.test(status);
  state.searchDone=data.search.isComplete===true||/Completed|Cancelled|TimedOut|Errored/i.test(status);
  state.searchFailedTerminal=/Errored/i.test(status);
  // slskd can publish completion and counters before saving its response list.
  const awaitingResults=state.searchDone&&!/Cancelled|Errored/i.test(status)&&Number.isInteger(data.search.fileCount)&&data.search.fileCount>state.searchReceivedFiles;
  state.searchWaitingSnapshot=awaitingResults;
  if(awaitingResults){
   state.searchFinishWaitStarted??=Date.now();state.searchRevision=null;
   if(Date.now()-state.searchFinishWaitStarted>=10000)throw new Error('Search results are still being prepared. Retry to refresh them.');
   state.searchDone=false;
  }else state.searchFinishWaitStarted=null;
  state.searchPhase=state.searchFailedTerminal?'error':/Cancelled/i.test(status)?'stopped':state.searchDone?'complete':'searching';
  state.searchError=state.searchFailedTerminal?'The remote search ended with an error. Retry to start a new search. Results found so far are kept.':null;
  if(state.page==='soulseek')renderSearchResults();
 }catch(error){
  if(id!==state.searchId||epoch!==state.searchEpoch)return;
  state.searchDone=true;state.searchPhase='error';state.searchError=error.message;
  if(state.page==='soulseek')renderSearchResults();
 }finally{
  if(state.searchRequest===request){state.searchRequest=null;if(!state.searchDone&&epoch===state.searchEpoch)state.searchTimer=setTimeout(pollSearch,state.groups.length?1500:700);}
 }
}
async function discardSearch(id){
 try{await api(`/soulseek/searches/${id}`,{method:'PUT'});await api(`/soulseek/searches/${id}`,{method:'DELETE'});}catch{}
}
async function startSearch(value,mode=state.searchMode){
 const text=String(value).trim();if(text.length<2||text.length>300)throw new Error('Enter between 2 and 300 characters');
 if(!['standard','extended'].includes(mode))throw new Error('Choose a search mode');
 const oldId=state.searchId,oldActive=oldId&&!state.searchDone;invalidateSearch();const epoch=state.searchEpoch;
 state.searchQuery=text;state.searchId=null;state.groups=[];state.searchDone=false;state.searchPhase='starting';state.searchError=null;state.searchFailedTerminal=false;state.searchRevision=null;state.searchSnapshot=null;state.searchVersion++;state.searchLimit=25;state.searchReceivedFiles=0;state.searchFinishWaitStarted=null;state.searchMode=mode;state.searchSubmittedMode=mode;state.searchReported={files:0,replies:0,locked:0};state.searchStartedAt=Date.now();state.searchLimitReached=false;state.searchWaitingSnapshot=false;state.searchFilter='';
 for(const key of state.treeOpen.keys())if(key.startsWith('["search",'))state.treeOpen.delete(key);
 if(state.page==='soulseek')renderSoulseek();
 // Releasing the previous search must not delay the next network search.
 if(oldActive)discardSearch(oldId);
 try{
  const result=await api('/soulseek/searches',{method:'POST',body:{query:text,...(mode==='extended'?{mode}: {})}});
  if(epoch!==state.searchEpoch){if(result.id)discardSearch(result.id);return;}
  if(!result.id)throw new Error('slskd did not return a search ID');
  state.searchId=result.id;state.searchPhase='searching';if(state.page==='soulseek')renderSoulseek();await pollSearch();
 }catch(error){if(epoch!==state.searchEpoch)return;state.searchDone=true;state.searchPhase='error';state.searchError=error.message;if(state.page==='soulseek')renderSoulseek();}
}
async function stopSearch(){
 const id=state.searchId;invalidateSearch();const epoch=state.searchEpoch;state.searchDone=true;state.searchPhase='stopped';state.searchError=null;
 if(state.page==='soulseek')renderSearchResults();
 if(id)try{await api(`/soulseek/searches/${id}`,{method:'PUT'});}catch(error){if(epoch!==state.searchEpoch)return;state.searchError=`Could not stop the remote search. ${error.message}`;if(state.page==='soulseek')renderSearchStatus();}
}
async function downloadFiles(group,files){
 const unique=[...new Map(files.map(file=>[file.filename,file])).values()];let queued=0;
 // The API accepts at most 500 files per request; large branches use batches.
 try{for(let i=0;i<unique.length;i+=500){const batch=unique.slice(i,i+500),result=await api('/soulseek/downloads',{method:'POST',body:{username:group.username,files:batch.map(f=>({filename:f.filename,size:f.size}))}});queued+=Number.isInteger(result.queued)?result.queued:batch.length;}}
 catch(error){throw new Error(`${queued?`${queued} files queued before the error. `:''}${error.message}`);}
 if(queued&&unique.length>1)state.downloadBatches.set(JSON.stringify([group.username,...unique.map(f=>f.filename).sort()]),{username:group.username,files:unique.map(f=>f.filename),name:group.user?`Files from ${group.username}`:group.name||basename(group.folder||'Files')});
 toast(queued?`${queued} files queued. See Downloads for progress.`:'These files are already in Downloads.');loadTransfers(true).catch(()=>{});
}
function transferStatus(file){
 const value=String(file.state||'');
 if(typeof file.state==='number'){if(file.state&32)return 'complete';if(file.state&64)return 'cancelled';if(file.state&16)return 'failed';if(file.state&8)return 'active';return 'queued';}
 if(/Succeeded/i.test(value))return 'complete';
 if(/Cancelled/i.test(value))return 'cancelled';
 if(/Errored|Rejected|Aborted|TimedOut|Completed/i.test(value))return 'failed';
 return /InProgress|Initializing/i.test(value)?'active':'queued';
}
const transferLabels={complete:'Downloaded',cancelled:'Cancelled',failed:'Failed',active:'Downloading',queued:'Queued'};
const transferKey=file=>JSON.stringify([file.username,file.id||file.filename]);
const folderKey=file=>JSON.stringify([file.username,...remoteParts(file.filename).slice(0,-1)]);
function transferProgress(files){
 const total=files.reduce((sum,file)=>sum+(file.size||0),0);
 const bytes=files.reduce((sum,file)=>sum+(transferStatus(file)==='complete'?(file.size||0):Math.min(file.size||0,Math.max(0,file.bytesTransferred||0))),0);
 return total?Math.min(100,bytes/total*100):files.every(file=>transferStatus(file)==='complete')?100:0;
}
async function cancelTransferFolder(key){
 const [scope,username,...path]=JSON.parse(key);
 if(scope!=='transfers'||state.cancellingFolders.has(key))return;
 const prefix=[...path];
 const files=state.transfers.filter(file=>file.username===username&&['queued','active'].includes(transferStatus(file))&&(()=>{const parts=remoteParts(file.filename);parts.pop();return prefix.every((part,index)=>parts[index]===part)&&parts.length>=prefix.length;})());
 if(!files.length)return;
 state.cancellingFolders.add(key);if(state.page==='transfers')renderTransfers();
 let cancelled=0,failed=0;
 try{
  for(let i=0;i<files.length;i+=4){const batch=files.slice(i,i+4);const results=await Promise.all(batch.map(async file=>{try{await api(`/soulseek/downloads/${encodeURIComponent(file.username)}/${encodeURIComponent(file.id)}`,{method:'DELETE'});cancelled++;}catch{failed++;}}));void results;}
  toast(failed?`${cancelled} files cancelled. ${failed} could not be cancelled.`:`${cancelled} files cancelled.` ,failed>0);
 }finally{state.cancellingFolders.delete(key);await loadTransfers(true);}
}
function notifyDownload(message){
 let stack=document.querySelector('#download-notices');if(!stack){stack=document.createElement('div');stack.id='download-notices';stack.setAttribute('aria-live','polite');document.body.append(stack);}
 const item=document.createElement('div');item.className='download-notice';item.innerHTML=`${icon('check')}<span>${esc(message)}</span><button class="quiet icon-button" data-action="dismiss-notice" aria-label="Dismiss notification">${icon('close')}</button>`;stack.append(item);while(stack.children.length>5)stack.firstElementChild.remove();setTimeout(()=>item.remove(),12000);
 if('Notification' in window&&Notification.permission==='granted'){try{new Notification('me&my music',{body:message,tag:message});}catch{}}
}
function observeTransfers(files){
 const previous=state.transferSeen,covered=new Set(),byRemote=new Map(files.map(f=>[JSON.stringify([f.username,f.filename]),f]));
 for(const [key,batch] of state.downloadBatches){const matches=batch.files.map(filename=>byRemote.get(JSON.stringify([batch.username,filename])));if(matches.every(file=>file&&transferStatus(file)==='complete')){notifyDownload(`Folder downloaded: ${batch.name} · ${batch.files.length} files`);for(const file of matches)covered.add(transferKey(file));state.downloadBatches.delete(key);}}
 if(state.transferInitialized){
  const changed=files.filter(f=>!covered.has(transferKey(f))&&transferStatus(f)==='complete'&&previous.get(transferKey(f))!=='complete');
  const folders=new Map();for(const file of files){const key=folderKey(file);if(!folders.has(key))folders.set(key,[]);folders.get(key).push(file);}
  const announced=new Set();
  for(const file of changed){const key=folderKey(file),group=folders.get(key),parts=remoteParts(file.filename);if(announced.has(key))continue;
   if(group.length>1&&group.every(f=>transferStatus(f)==='complete')){notifyDownload(`Folder downloaded: ${parts.at(-2)||'Files'} · ${group.length} files`);announced.add(key);}
   else notifyDownload(`File downloaded: ${basename(file.filename)}`);
  }
 }
 state.transferInitialized=true;state.transferSeen=new Map(files.map(file=>[transferKey(file),transferStatus(file)]));
}
async function loadTransfers(fresh=false){
 if(state.transferRequest){await state.transferRequest;if(fresh)return loadTransfers();return;}
 const epoch=state.transferEpoch;
 state.transferRequest=(async()=>{const data=await api('/soulseek/downloads');if(epoch!==state.transferEpoch||!document.querySelector('.shell'))return;
  const files=[];for(const user of Array.isArray(data)?data:[])for(const directory of user.directories||[])for(const file of directory.files||[])files.push({...file,username:user.username});
  observeTransfers(files);state.transfers=files;if(state.page==='transfers')renderTransfers();
 })();
 try{await state.transferRequest;}finally{state.transferRequest=null;}
}
function transferCompare(a,b){
 const mode=state.transferSort;
 if(mode==='name')return a.filename.localeCompare(b.filename);
 if(mode==='status'){const rank={active:0,queued:1,failed:2,cancelled:3,complete:4};return rank[transferStatus(a)]-rank[transferStatus(b)]||a.filename.localeCompare(b.filename);}
 if(mode==='progress')return transferProgress([b])-transferProgress([a])||a.filename.localeCompare(b.filename);
 if(mode==='size')return (b.size||0)-(a.size||0)||a.filename.localeCompare(b.filename);
 return (Date.parse(b.requestedAt)||0)-(Date.parse(a.requestedAt)||0)||a.filename.localeCompare(b.filename);
}
function transferNodeCompare(a,b){
 const mode=state.transferSort;
 if(mode==='name')return a.name.localeCompare(b.name);
 if(mode==='size')return b.files.reduce((n,f)=>n+(f.size||0),0)-a.files.reduce((n,f)=>n+(f.size||0),0)||a.name.localeCompare(b.name);
 if(mode==='progress')return transferProgress(b.files)-transferProgress(a.files)||a.name.localeCompare(b.name);
 return transferCompare([...a.files].sort(transferCompare)[0],[...b.files].sort(transferCompare)[0]);
}
function renderTransfers(){
 const content=document.querySelector('#content');if(!content||state.page!=='transfers')return;
 if(!document.querySelector('#transfer-tree'))content.innerHTML=heading('04','Downloads','',`<button data-nav="inbox">${icon('inbox')}Inbox</button><button data-action="clear-downloads">${icon('trash')}Clear finished</button>`)+`<div class="list-toolbar"><label>Show<select id="transfer-filter"><option value="all">All downloads</option><option value="active">Active</option><option value="complete">Downloaded</option><option value="failed">Failed / cancelled</option></select></label><label>Sort by<select id="transfer-sort"><option value="newest">Newest first</option><option value="name">Name</option><option value="status">Status</option><option value="progress">Progress</option><option value="size">Size</option></select></label><span id="transfer-count" class="muted"></span></div><div id="transfer-tree"></div>`;
 document.querySelector('#transfer-sort').value=state.transferSort;document.querySelector('#transfer-filter').value=state.transferFilter;
 const all=state.transfers,filtered=all.filter(f=>state.transferFilter==='all'||(state.transferFilter==='active'?['active','queued'].includes(transferStatus(f)):state.transferFilter==='failed'?['failed','cancelled'].includes(transferStatus(f)):transferStatus(f)==='complete'));
 document.querySelector('[data-action="clear-downloads"]').disabled=!all.some(f=>['complete','failed','cancelled'].includes(transferStatus(f)));
 document.querySelector('#transfer-count').textContent=`${filtered.length} of ${all.length} files`;
 rememberTree('transfers');
 // Build before filtering, so a folder never appears complete while another child is hidden.
 const shown=new Set(filtered.map(transferKey));
 const render=(node,depth)=>{
  if(!node.files.some(file=>shown.has(transferKey(file))))return '';
  const progress=transferProgress(node.files),done=node.files.filter(f=>transferStatus(f)==='complete').length,failed=node.files.filter(f=>['failed','cancelled'].includes(transferStatus(f))).length;
  const childNodes=[...node.children.values()].sort(transferNodeCompare);
  const body=childNodes.map(n=>render(n,depth+1)).join('')+node.direct.filter(f=>shown.has(transferKey(f))).sort(transferCompare).map(file=>{
   const status=transferStatus(file),percent=transferProgress([file]);
   return `<div class="tree-file transfer-file" data-transfer-id="${esc(file.id)}">${icon('music')}<span class="tree-label">${esc(basename(file.filename))}<small>${size(file.size)} · <span class="${status==='failed'?'warning-text':''}">${transferLabels[status]}</span>${['active','queued'].includes(status)&&file.placeInQueue?` · queue: ${esc(file.placeInQueue)}`:''}</small></span><div class="tree-progress"><progress aria-label="${esc(basename(file.filename))} progress" max="100" value="${percent}"></progress><small>${percent.toFixed(0)}%${status==='active'&&file.averageSpeed?` · ${size(file.averageSpeed)}/s`:''}</small></div>${['queued','active'].includes(status)?`<button class="small quiet" data-cancel-user="${esc(file.username)}" data-cancel-id="${esc(file.id)}">Cancel</button>`:`<span class="badge${status==='failed'?' warm':''}">${transferLabels[status]}</span>`}</div>`;
  }).join('');
  const active=node.files.filter(f=>['queued','active'].includes(transferStatus(f)));
  const key=treeKey('transfers',node),cancel=active.length&&!node.user?`<button class="small quiet" data-cancel-folder="${esc(key)}" ${state.cancellingFolders.has(key)?'disabled':''}>${state.cancellingFolders.has(key)?'Cancelling…':'Cancel folder'}</button>`:'';
  return treeBranch('transfers',node,depth,body,`${cancel}<span class="tree-progress"><progress aria-label="${esc(node.name)} progress" max="100" value="${progress}"></progress><small>${progress.toFixed(0)}%</small></span>`,`${done}/${node.files.length} downloaded${failed?` · ${failed} failed / cancelled`:''} · ${size(node.files.reduce((n,f)=>n+(f.size||0),0))}`);
 };
 document.querySelector('#transfer-tree').innerHTML=all.length?`<div class="remote-tree" data-tree-scope="transfers">${remoteTree(all).sort(transferNodeCompare).map(n=>render(n,0)).join('')||'<div class="empty"><h3>No downloads in this filter</h3></div>'}</div>`:`<div class="empty">${icon('download')}<h3>No downloads</h3><p>Download music from Soulseek to see it here.</p><button class="primary" data-nav="soulseek">Search music ${icon('arrow')}</button></div>`;
}
function matchDialog(path,automatic=true){
 const entry=path?{path,name:basename(path),directory:true}:state.selected;if(!entry?.directory||(!path&&root()!=='inbox'))return;state.matchAuto=automatic;state.matchPath=entry.path;state.matchGeneration=(state.matchGeneration||0)+1;
 showModal('Match album',`<p>${esc(entry.name)}</p><form id="release-form"><div class="match-fields"><div><label for="match-artist">Album artist</label><input id="match-artist" name="artist" maxlength="300" placeholder="Read from tags"></div><div><label for="match-album">Album</label><input id="match-album" name="album" maxlength="300" placeholder="Read from tags"></div></div><button class="primary" type="submit">${icon('search')}Find matches</button></form><div id="release-results"></div><details class="manual-release"><summary>Use a MusicBrainz release ID</summary><form id="mbid-form" class="search-form"><input name="mbid" aria-label="MusicBrainz release ID" placeholder="Release MBID or URL" required><button type="submit">Preview</button></form></details>`);searchReleases();
}
async function searchReleases(artist,album){
 const el=document.querySelector('#release-results'),generation=++state.matchGeneration;el.innerHTML='<div class="loading"><span class="spinner"></span>Matching tags and tracks…</div>';
 try{const result=await api('/musicbrainz/match',{method:'POST',body:{path:state.matchPath,...(artist===undefined?{}:{artist,album})}});
  if(generation!==state.matchGeneration||!el.isConnected||!modal.open)return;
  const artistField=document.querySelector('#match-artist'),albumField=document.querySelector('#match-album');
  const edited=artist===undefined&&((artistField?.value&&artistField.value!==result.artist)||(albumField?.value&&albumField.value!==result.album));
  if(artist===undefined){const a=document.querySelector('#match-artist'),b=document.querySelector('#match-album');if(a&&!a.value)a.value=result.artist;if(b&&!b.value)b.value=result.album;}
  if(state.page==='inbox')loadFiles().catch(()=>{});
  const chosen=result.selected_release_id||result.recommended_release_id;
  if(chosen&&!edited&&state.matchAuto!==false){await makePreview(chosen);return;}
  el.innerHTML=`<p class="field-help">${result.tracks} local tracks · ${result.has_tags?'Uses embedded tags, track names and durations.':'No album tags found. Confirm the artist and album above.'}</p>`+(result.candidates.length?`<div class="release-list">${result.candidates.map(release=>`<article class="release-card"><div><h3>${esc(release.artist)} — ${esc(release.title)}</h3><p>${[release.date,release.country,release.format,`${release.tracks} tracks`,release.disambiguation].filter(Boolean).map(esc).join(' · ')}</p>${release.extra_files||release.missing_tracks?`<p class="warning-text">${release.extra_files} extra files · ${release.missing_tracks} missing tracks</p>`:''}</div><div class="release-actions"><span class="match-score">${release.confidence}%</span><a href="https://musicbrainz.org/release/${esc(release.id)}" target="_blank" rel="noreferrer" aria-label="Open release in MusicBrainz">${icon('external')}</a><button class="small" data-release="${esc(release.id)}">Preview</button></div></article>`).join('')}</div>`:'<p class="search-help">No matches. Check the artist and album, or use a release MBID.</p>');
  const notices=[...(result.warnings||[])];
  if(result.candidates.length&&result.candidates[0].confidence<80)notices.push('No confident match yet. These are weak suggestions, not an identified album. Check the artist credit or use an exact release ID.');
  if(notices.length)el.insertAdjacentHTML('afterbegin',`<div class="plan-banner warning">${notices.map(esc).join('<br>')}</div>`);
 }catch(error){if(generation===state.matchGeneration&&el.isConnected)el.innerHTML=`<div class="error-box">${esc(error.message)}</div>`;}
}
async function makePreview(releaseId){
 const job=await api('/imports/preview',{method:'POST',body:{path:state.matchPath,release_id:releaseId}});
 showModal('Preparing preview',`<div class="loading"><span class="spinner"></span>Matching tracks and preparing tags…</div><p>You can close this window. Find the preview in Tasks.</p>`,`<button data-cancel-job="${esc(job.id)}">Cancel task</button>`);modal.dataset.jobId=job.id;
 watchJob(job.id);
}
async function watchJob(id){
 const epoch=state.transferEpoch;let job;
 try{job=await api(`/jobs/${id}`);}catch(error){if(epoch===state.transferEpoch)toast(error.message,true);return;}
 if(epoch!==state.transferEpoch||!document.querySelector('.shell'))return;
 const ownsModal=modal.open&&modal.dataset.jobId===id;
 if(job.status==='queued'||job.status==='running'){setTimeout(()=>{if(epoch===state.transferEpoch)watchJob(id);},1800);return;}
 if(job.status==='ready'){if(ownsModal)renderPlan(job);else toast('Preview ready. Open it in Tasks.');}
 else if(job.status==='done'){if(ownsModal)modal.close();const cleanup=job.result.cleanup;toast(`Album imported: ${job.result.files} files. ${cleanup?.status==='deleted'?'Inbox folder deleted.':cleanup?.message||'Original files remain in Inbox.'}`,['failed','skipped'].includes(cleanup?.status));if(['inbox','library'].includes(state.page))loadFiles().catch(()=>{});}
 else if(job.status==='cancelled'){if(ownsModal)modal.close();}
 else{if(ownsModal)showModal('Review needed',`<div class="error-box">${esc(job.error||'Task interrupted')}</div>`);else toast(job.error||'Task interrupted',true);}
 if(state.page==='jobs')loadJobs().catch(()=>{});
}
function renderPlan(job){
 const plan=job.kind==='match'?job.result.plan:job.result,manual=plan.mode==='manual',weak=!manual&&plan.confidence<90;
 const banner=manual?`<strong>${esc(plan.album)}</strong><br>Copy ${plan.rows.length} files to <code>Library/${esc(plan.destination)}</code>.<br>Files, artwork and existing tags are kept as-is. No MusicBrainz lookup.`:`<strong>${esc(plan.artist)} — ${esc(plan.album)}</strong><br>Match: ${plan.confidence}%. ${weak?'Check the track mapping carefully.':'Review the track mapping.'}<br>Create ${plan.rows.length} copies in Library.`;
 const cleanup=plan.delete_source?`<div class="cleanup-warning"><strong>After import, permanently delete Inbox/${esc(plan.source)} and everything inside it, including artwork and other files.</strong></div>`:'<br>Original files remain in Inbox.';
 const rows=plan.rows.map(row=>manual?`<div class="plan-track"><span class="muted">${icon(row.audio?'music':'file')}${esc(row.source)}</span><code>${esc(row.destination)}</code></div>`:`<div class="plan-track"><span class="muted">${esc(row.source)}</span><div class="tag-diff"><dl>${diffTags(row.before)}</dl><div class="tag-arrow">${icon('arrow')}</div><dl>${diffTags(row.after)}</dl></div><code>${esc(row.destination)}</code></div>`).join('');
 showModal(manual?'Add to Library':'Import preview',`<div class="plan-banner${weak?' warning':''}">${banner}${cleanup}</div>${rows}<p class="field-help">Preview valid for one hour.${manual?'':' Artwork and non-audio files are not copied automatically.'}</p>`,`<button data-cancel-job="${esc(job.id)}">Reject</button>${manual?`<button data-manual-back="${esc(plan.source)}" data-manual-target="${esc(plan.destination)}">Back</button>`:`<button data-match-again="${esc(plan.source)}">Back</button>`}<button class="primary" data-apply-plan="${esc(job.id)}">${icon('check')}${plan.delete_source?'Import & delete Inbox folder':manual?'Add to Library':'Import album'}</button>`);modal.dataset.jobId=job.id;
}

function diffTags(tags){return [['Track',tags.title],['Artist',tags.artist],['Album',tags.album],['Year',tags.year||'—'],['Track number',`${tags.disc||1}.${tags.track||'—'} / ${tags.tracktotal||'—'}`]].map(([key,value])=>`<dt>${key}</dt><dd>${esc(value||'—')}</dd>`).join('');}
const statusLabels={queued:'Queued',running:'Running',ready:'Ready for review',done:'Done',applied:'Applied',applying:'Importing',failed:'Error',interrupted:'Interrupted',cancelled:'Cancelled',expired:'Expired'};
async function loadJobs(){
 const jobs=await api('/jobs');state.jobs=jobs;if(state.page!=='jobs')return;
 document.querySelector('#content').innerHTML=heading('05','Tasks','',`<button data-action="clear-jobs" ${jobs.some(j=>['done','applied','failed','interrupted','cancelled','expired'].includes(j.status))?'':'disabled'}>${icon('trash')}Clear finished</button>`)+(jobs.length?`<div class="jobs-list">${jobs.map(job=>`<article class="job-card"><div><h3>${job.kind==='match'?'Match album':job.kind==='preview'?(job.result?.mode==='manual'?'Copy preview':'Match and preview'):'Import to Library'}${job.source?` · ${esc(job.source)}`:''}${job.result?.album?` · ${esc(job.result.artist)} — ${esc(job.result.album)}`:''}</h3><p>${date(job.created)}${job.error?`<br>${esc(job.error)}`:''}${job.result?.files?` · ${job.result.files} files copied`:''}${job.result?.cleanup?.status==='deleted'?' · Inbox folder deleted':''}${job.result?.cleanup?.message?`<br>${esc(job.result.cleanup.message)}`:''}${job.result?.preview_error?`<br>${esc(job.result.preview_error)}`:''}</p></div><div class="job-actions"><span class="badge${['failed','interrupted','expired'].includes(job.status)?' warm':''}">${esc(statusLabels[job.status]||job.status)}</span>${['preview','match'].includes(job.kind)&&job.status==='ready'?`<button class="small primary" data-show-plan="${esc(job.id)}">Review</button>`:''}${['preview','match'].includes(job.kind)&&['queued','running','ready'].includes(job.status)?`<button class="small" data-cancel-job="${esc(job.id)}">${job.status==='ready'?'Reject':'Cancel'}</button>`:''}</div></article>`).join('')}</div>`:`<div class="empty">${icon('jobs')}<h3>No tasks</h3><p>Match an album in Inbox to create a preview.</p></div>`);
}
const historyTitles={upload:'Files uploaded',move:'Moved / renamed',mkdir:'Folder created',delete:'Deleted',import:'Album imported',download:'Download queued'};
async function loadHistory(){state.history=await api('/history');if(state.page==='history')renderHistory();}
function renderHistory(){
 const content=document.querySelector('#content');
 content.innerHTML=heading('06','History','')+`<div class="list-toolbar"><label>Operation<select id="history-filter"><option value="all">All operations</option>${Object.entries(historyTitles).map(([id,label])=>`<option value="${id}">${label}</option>`).join('')}</select></label><span class="muted">Latest 100 operations</span></div><div id="history-timeline"></div>`;
 document.querySelector('#history-filter').value=state.historyFilter;
 const events=state.history.filter(e=>state.historyFilter==='all'||e.kind===state.historyFilter),days=new Map();
 for(const event of events){const day=new Date(event.created*1000).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'});if(!days.has(day))days.set(day,[]);days.get(day).push(event);}
 document.querySelector('#history-timeline').innerHTML=events.length?[...days].map(([day,items])=>`<section class="history-day"><h2>${esc(day)}</h2><ol class="history-timeline">${items.map(event=>{
  const d=event.data,kind=event.kind,detail=kind==='move'?`<span class="history-path">${esc(d.source)}</span>${icon('arrow')}<span class="history-path">${esc(d.destination)}</span>`:['mkdir','delete'].includes(kind)?`<span class="history-path">${esc(d.path)}</span>`:kind==='upload'?`${d.root==='inbox'?'Inbox':'Library'}/${esc(d.path||'')}<span class="muted"> · ${esc(d.files)} files</span>`:kind==='import'?`${d.artist?esc(d.artist)+' — ':''}${esc(d.album)}<span class="muted"> · ${esc(d.files)} files</span>`:`${esc(d.username)}<span class="muted"> · ${esc(d.files)} files</span>`;
  return `<li class="history-event${event.undone?' undone':''}"><span class="history-marker">${icon(({upload:'upload',move:'move',mkdir:'folder',delete:'trash',import:'disc',download:'download'})[kind]||'history')}</span><time datetime="${new Date(event.created*1000).toISOString()}">${new Date(event.created*1000).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})}</time><div class="history-body"><div class="history-title"><strong>${esc(historyTitles[kind]||kind)}</strong>${d.root?`<span class="badge">${d.root==='inbox'?'Inbox':'Library'}</span>`:''}${event.undone?'<span class="badge">Undone</span>':''}</div><div class="history-detail">${detail}</div></div>${!event.undone&&['move','mkdir'].includes(kind)?`<button class="small quiet" data-undo="${esc(event.id)}">${icon('history')}Undo</button>`:''}</li>`;
 }).join('')}</ol></section>`).join(''):'<div class="empty"><h3>No operations</h3><p>File operations and queued downloads will appear here.</p></div>';
}
function notificationSetting(){return !('Notification' in window)?'Browser notifications are unavailable. Download notices appear in the app.':Notification.permission==='granted'?'Browser notifications enabled.':Notification.permission==='denied'?'Browser notifications are blocked. Change the permission in your browser settings.':'Show a browser notification when a download finishes.';}
function renderSettings(){
 const system=state.system;
 document.querySelector('#content').innerHTML=heading('07','Settings','Accounts and services',`<button data-action="refresh-system">${icon('refresh')}Check</button>`)+`
 <section class="preferences-panel"><div class="preference-row"><div><h2>Appearance</h2><p>Theme</p></div>${themePicker()}</div><div class="preference-row"><div><h2>Download notifications</h2><p id="notification-status">${notificationSetting()}</p></div>${'Notification' in window&&Notification.permission==='default'?'<button data-action="enable-notifications">Enable</button>':''}</div><div class="preference-row"><div><label class="preference-title" for="delete-inbox-after-import">Delete Inbox folder after import</label><p>After a successful import, permanently delete the source folder and all its contents. Each import preview shows the folder that will be deleted.</p></div><input class="preference-switch" id="delete-inbox-after-import" type="checkbox" role="switch" ${state.preferences.delete_inbox_after_import?'checked':''}></div><div class="preference-row"><div><h2>Session</h2><p>Sign out of the music manager.</p></div><button data-action="logout">${icon('logout')}Sign out</button></div></section>
 <section id="soulseek-account" class="account-panel" aria-label="Soulseek account"></section>
 <div class="connection-grid"><article class="connection">${icon('search')}<h2>slskd</h2><p>Search and downloads</p><span class="badge${system?.slskd?'':' warm'}">${system?.slskd?'API available':'API unavailable'}</span></article><article class="connection">${icon('disc')}<h2>beets + MusicBrainz</h2><p>Album matching and tagging</p><span class="badge">beets installed</span></article><article class="connection">${icon('music')}<h2>Navidrome</h2><p>Point Navidrome at the Library folder.</p>${system?.navidrome_url?`<a href="${esc(system.navidrome_url)}" target="_blank" rel="noreferrer">Open Navidrome ↗</a>`:'<p>Set NAVIDROME_URL to add a shortcut.</p>'}</article></div>`;
 renderAccountPanel();
}
function renderAccountPanel(){
 const el=document.querySelector('#soulseek-account');if(!el)return;
 const account=state.account;
 if(!account){el.innerHTML='<div class="loading"><span class="spinner"></span>Checking Soulseek…</div>';return;}
 const online=account.logged_in, register=state.authMode==='register';
 el.innerHTML=`<div class="section-heading"><h2>Soulseek · Account</h2><button class="quiet small" data-action="soulseek-refresh">${icon('refresh')}Refresh status</button></div><div class="account-status"><span class="badge${online?'':' warm'}">${online?'Signed in':account.busy||account.transitioning?'Connecting…':account.api_reachable?'Not signed in to Soulseek':'slskd unavailable'}</span>${online?`<span>Signed in as <strong>${esc(account.username)}</strong></span>`:''}</div>
 ${account.error?`<div class="error-box"><strong>${esc(account.error)}</strong>${account.failure?`<p class="field-help">Code: ${esc(account.failure.code)} · Stage: ${esc(({login:'Soulseek login',proxy:'Proxy',slskd_api:'API slskd',network:'Network',configuration:'Configuration'})[account.failure.stage]||account.failure.stage)}</p><p>${esc(account.failure.hint||'')}</p>`:''}</div>`:''}
 <p class="field-help">${account.proxy?.error?`Proxy: ${esc(account.proxy.error.message)} ${esc(account.proxy.error.hint)}`:account.proxy?.enabled?`SOCKS5 proxy: ${esc(account.proxy.host)}:${esc(account.proxy.port)} · Soulseek and MusicBrainz`:'Connection: direct'}</p>
 ${online?`<p class="field-help">${account.saved?'Reconnect automatically after a restart.':'Sign in again after a restart.'}</p><div class="account-actions"><button data-action="soulseek-logout">${icon('logout')}Sign out of Soulseek</button>${account.saved?'<button class="quiet" data-action="soulseek-forget">Forget account</button>':''}</div>`:!account.managed?'<p class="field-help">Managed login requires the supplied Compose configuration. See the README for external slskd setup.</p>':`
 <div class="tabbar"><button class="${register?'':'active'}" data-action="soulseek-auth-login">Sign in</button><button class="${register?'active':''}" data-action="soulseek-auth-register">Create account</button></div>
 <p class="field-help">${register?'Choose an available username and a password.':'Use your Soulseek network account.'}</p>
 <form id="soulseek-account-form" data-mode="${register?'register':'login'}" class="account-form"><div><label for="soulseek-username">Soulseek username</label><input id="soulseek-username" name="username" autocomplete="username" required maxlength="255"></div><div><label for="soulseek-password">Password</label><input id="soulseek-password" name="soulseek_password" type="password" autocomplete="${register?'new-password':'current-password'}" required maxlength="512"></div>${register?'<div><label for="soulseek-confirm">Confirm password</label><input id="soulseek-confirm" name="password_confirm" type="password" autocomplete="new-password" required maxlength="512"></div>':''}<label class="checkbox-label"><input type="checkbox" name="remember" checked>Remember account</label><p class="login-error account-full" id="soulseek-account-error" role="status" aria-live="polite"></p><div class="account-actions account-full"><button class="primary" type="submit" ${account.busy?'disabled':''}>${icon('arrow')}${register?'Create account':'Sign in'}</button>${account.saved?'<button type="button" data-action="soulseek-reconnect">Reconnect</button><button type="button" class="quiet" data-action="soulseek-forget">Forget account</button>':''}</div></form>`}`;
}
function playFile(path){
 const entry=state.entries.find(e=>e.path===path);state.player={path,root:root()};
 document.querySelector('#player-slot').innerHTML=`<section class="player" aria-label="Player"><div class="player-title">${icon('disc')}<div><strong>${esc(entry?.name||basename(path))}</strong><small>Library audio</small></div></div><audio id="audio-player" controls autoplay src="${esc(mediaURL(path))}"></audio><button class="quiet icon-button" data-action="close-player" aria-label="Close player">${icon('close')}</button></section>`;
 const player=document.querySelector('#audio-player');player.addEventListener('error',()=>toast('Your browser cannot play this audio format.',true));player.play().catch(()=>{});
}
document.addEventListener('input',event=>{if(event.target.id==='search-filter'){state.searchFilter=event.target.value;state.searchLimit=25;clearTimeout(state.searchFilterTimer);state.searchFilterTimer=setTimeout(()=>{if(state.page==='soulseek')renderSearchResults();},150);}if(event.target.id==='manual-album-name'){state.manualAlbumName=event.target.value;updateManualDestination();}if(event.target.id==='file-filter'){state.filter=event.target.value;scheduleLibrarySearch();}});
document.addEventListener('dblclick',event=>{const row=event.target.closest('[data-select]');if(!row)return;const entry=state.entries.find(e=>e.path===row.dataset.select);if(entry?.directory)openFolder(entry.path).catch(error=>toast(error.message,true));else if(entry?.audio)playFile(entry.path);});
document.addEventListener('keydown',event=>{if(event.key==='Enter'&&event.target.matches('tr[data-select]')){selectFile(event.target.dataset.select);}});
function manualImportDialog(path,destination=''){
 const entry=path?{path,name:basename(path),directory:true}:state.selected;
 if(!entry?.directory||(!path&&root()!=='inbox'))return;
 state.moveSource={...entry,root:'library',mode:'import'};state.manualAlbumName=destination?basename(destination):entry.name;
 openMovePicker(destination?destination.split('/').slice(0,-1).join('/'):'').catch(error=>toast(error.message,true));
}
function updateManualDestination(){
 const name=state.manualAlbumName,valid=Boolean(name)&&!['.','..'].includes(name)&&!/[\\/]/.test(name)&&!state.pickerEntries.some(entry=>entry.name===name);
 const button=modal.querySelector('[data-action="confirm-manual"]');if(button)button.disabled=!valid;
 const label=modal.querySelector('#manual-destination');if(label)label.textContent='Library/'+join(state.moveDestination,name);
}
async function openMovePicker(path){
 const source=state.moveSource;if(!source)return;const manual=source.mode==='import';
 const generation=state.pickerGeneration=(state.pickerGeneration||0)+1;
 const data=await api(`/files?${query({root:source.root,path})}`);
 if(generation!==state.pickerGeneration)return;
 state.moveDestination=data.path==='.'?'':data.path;state.pickerEntries=data.entries;
 const destination=state.moveDestination,chunks=destination?destination.split('/'):[];
 const crumbs=`<button class="quiet" data-picker-path="">${source.root==='inbox'?'Inbox':'Library'}</button>`+chunks.map((name,i)=>`<span>/</span><button class="quiet" data-picker-path="${esc(chunks.slice(0,i+1).join('/'))}">${esc(name)}</button>`).join('');
 const dirs=data.entries.filter(entry=>entry.directory&&(manual||(entry.path!==source.path&&!entry.path.startsWith(source.path+'/'))));
 const valid=join(destination,source.name)!==source.path&&!(source.directory&&(destination===source.path||destination.startsWith(source.path+'/')));
 const manualForm=manual?`<p class="field-help">Choose a parent folder in Library. The album folder will be copied with its files, artwork and existing tags.</p><label for="manual-album-name">Album folder name</label><input id="manual-album-name" value="${esc(state.manualAlbumName)}" maxlength="255"><code class="manual-destination" id="manual-destination"></code><details class="picker-create"><summary>${icon('plus')}New folder</summary><form id="picker-new-folder" class="search-form"><input name="folder" required maxlength="255" placeholder="New folder name" aria-label="New Library folder name"><button type="submit">Create</button></form></details>`:'';
 showModal(manual?'Add to Library':'Move '+esc(source.name),`<div class="breadcrumbs picker-breadcrumbs">${crumbs}</div>${manualForm}<div class="folder-picker">${destination?`<button data-picker-path="${esc(chunks.slice(0,-1).join('/'))}">${icon('arrow')}<span>Parent folder</span></button>`:''}${dirs.map(entry=>`<button data-picker-path="${esc(entry.path)}">${icon('folder')}<span>${esc(entry.name)}</span>${icon('arrow')}</button>`).join('')}${!dirs.length?'<p class="field-help">No subfolders</p>':''}</div>`,`<button data-action="close-modal">Cancel</button>${manual?'<button class="primary" data-action="confirm-manual">Preview copy</button>':`<button class="primary" data-action="confirm-move" ${valid?'':'disabled'}>Move here</button>`}`);
 if(manual)updateManualDestination();
}
async function confirmManual(button){
 const source=state.moveSource;button.disabled=true;
 const job=await api('/imports/manual-preview',{method:'POST',body:{path:source.path,destination:join(state.moveDestination,state.manualAlbumName)}});
 showModal('Preparing copy',`<div class="loading"><span class="spinner"></span>Checking files and destination…</div><p>Original tags and artwork will be retained.</p>`,`<button data-cancel-job="${esc(job.id)}">Cancel task</button>`);modal.dataset.jobId=job.id;watchJob(job.id);
}
async function confirmMove(button){
 const source=state.moveSource,destination=join(state.moveDestination,source.name);button.disabled=true;
 await api('/move',{method:'POST',body:{root:source.root,source:source.path,destination}});
 modal.close();state.selected=null;await loadFiles();toast('Moved '+source.name);
}
function deleteDialog(){
 if(!state.selected)return;state.deleteSource={...state.selected,root:root()};const entry=state.deleteSource;
 showModal('Delete '+(entry.directory?'folder':'file')+'?',`<p><strong>${esc(entry.name)}</strong></p><p>${entry.directory?'The folder and everything inside it will be permanently deleted.':'This file will be permanently deleted.'} This cannot be undone.</p>`,`<button data-action="close-modal">Cancel</button><button class="danger" data-action="confirm-delete">${icon('trash')}Delete</button>`);
}
async function confirmDelete(button){
 const entry=state.deleteSource;button.disabled=true;
 await api('/files',{method:'DELETE',body:{root:entry.root,path:entry.path}});
 modal.close();state.selected=null;await loadFiles();toast('Deleted '+entry.name);
}
function cancelDragHover(){clearTimeout(state.dragHoverTimer);state.dragHoverKey=null;document.querySelectorAll('.drop-target').forEach(el=>el.classList.remove('drop-target'));}
function finishDrag(render=true){
 cancelDragHover();state.drag=null;document.body.classList.remove('is-dragging');
 if(render&&['library','inbox'].includes(state.page))renderFiles();
}
function dragCanVisit(path){const source=state.drag;return source&&root()===source.root&&path!==source.path&&!(source.directory&&path.startsWith(source.path+'/'));}
function validDrop(path){return dragCanVisit(path)&&join(path,state.drag.name)!==state.drag.path;}
function externalFiles(event){return !state.drag&&[...(event.dataTransfer?.types||[])].includes('Files');}
function clearSystemDrop(){state.systemDragDepth=0;document.querySelector('#system-drop-overlay')?.remove();document.querySelectorAll('.upload-drop-target').forEach(el=>el.classList.remove('upload-drop-target'));}
function showSystemDrop(event){
 if(!['library','inbox'].includes(state.page)||!document.querySelector('.shell'))return;
 let overlay=document.querySelector('#system-drop-overlay');if(!overlay){overlay=document.createElement('div');overlay.id='system-drop-overlay';document.body.append(overlay);}
 const target=event.target.closest('[data-drop-path]');document.querySelectorAll('.upload-drop-target').forEach(el=>el.classList.remove('upload-drop-target'));if(target)target.classList.add('upload-drop-target');
 const path=target?.dataset.dropPath??state.path;overlay.innerHTML=`<div>${icon('upload')}<strong>Upload to ${root()==='inbox'?'Inbox':'Library'}${path?'/'+esc(path):''}</strong><span>Files and folders · Existing files are kept</span></div>`;
}
async function readDropped(sources, fallback){
 const files=[],directories=[];
 async function visit(entry,parent=''){
  const path=join(parent,entry.name);
  if(files.length+directories.length>10000)throw new Error('Choose fewer than 10,000 files and folders at a time.');
  if(entry.isFile){const file=await new Promise((resolve,reject)=>entry.file(resolve,reject));files.push({file,path});}
  else if(entry.isDirectory){directories.push(path);const reader=entry.createReader();while(true){const batch=await new Promise((resolve,reject)=>reader.readEntries(resolve,reject));if(!batch.length)break;for(const child of batch)await visit(child,path);}}
 }
 if(sources.some(source=>source.entry)){for(const source of sources){if(source.entry)await visit(source.entry);else if(source.file)files.push({file:source.file,path:source.file.name});}}
 else for(const file of fallback)files.push({file,path:file.webkitRelativePath||file.name});
 return {files,directories};
}
function uploadProgress(upload,bytes,index){
 const progress=modal.querySelector('#upload-progress'),label=modal.querySelector('#upload-progress-label');
 if(modal.dataset.upload!=='active'||!progress||!label)return;
 const percent=upload.total?Math.min(100,bytes/upload.total*100):upload.files.length?index/upload.files.length*100:100;
 progress.value=percent;label.textContent=`${index} / ${upload.files.length} files · ${size(bytes)} / ${size(upload.total)} · ${percent.toFixed(0)}%`;
}
function uploadBlob(upload,index,offset){
 return new Promise((resolve,reject)=>{
  const xhr=new XMLHttpRequest();upload.xhr=xhr;xhr.open('PUT',`/api/uploads/${upload.id}/${index}`);xhr.setRequestHeader('X-Requested-With','meandmymusic');xhr.setRequestHeader('Content-Type','application/octet-stream');
  xhr.upload.onprogress=event=>uploadProgress(upload,offset+event.loaded,index);
  xhr.onload=()=>{let data;try{data=JSON.parse(xhr.responseText);}catch{data={detail:`Upload failed (HTTP ${xhr.status}).`};}if(xhr.status>=200&&xhr.status<300)resolve(data);else{if(xhr.status===401)showLogin();reject(new Error(typeof data.detail==='string'?data.detail:'Upload failed.'));}};
  xhr.onerror=()=>reject(new Error('Upload connection interrupted. No files were published.'));xhr.onabort=()=>reject(new Error('Upload cancelled.'));xhr.send(upload.files[index].file);
 });
}
async function startUpload(files,directories,location){
 if(state.upload){toast('An upload is already in progress.',true);return;}
 if(!files.length&&!directories.length){toast('No readable files were dropped. Try Upload folder.',true);return;}
 if(!location&&!['library','inbox'].includes(state.page)){toast('Open Library or Inbox to upload files.',true);return;}
 const upload={files,directories,root:location?.root||root(),path:location?.path??state.path,total:files.reduce((sum,entry)=>sum+entry.file.size,0),cancelled:false};state.upload=upload;
 showModal('Uploading',`<p>Destination: ${upload.root==='inbox'?'Inbox':'Library'}/${esc(upload.path)}</p><progress id="upload-progress" max="100" value="0" aria-label="Upload progress"></progress><p id="upload-progress-label">Preparing ${files.length} files…</p><p>Keep this page open until the upload finishes.</p>`,`<button data-action="cancel-upload">Cancel upload</button>`);modal.dataset.upload='active';
 try{
  const result=await api('/uploads',{method:'POST',body:{root:upload.root,path:upload.path,files:files.map(entry=>({path:entry.path,size:entry.file.size})),directories}});upload.id=result.id;
  let bytes=0;for(let i=0;i<files.length;i++){if(upload.cancelled)throw new Error('Upload cancelled.');await uploadBlob(upload,i,bytes);bytes+=files[i].file.size;uploadProgress(upload,bytes,i+1);}
  if(upload.cancelled)throw new Error('Upload cancelled.');
  const complete=await api(`/uploads/${upload.id}/complete`,{method:'POST'});upload.committed=true;if(modal.dataset.upload==='active')modal.close();toast(`Uploaded ${complete.files} files and ${complete.folders} folders to ${upload.root==='inbox'?'Inbox':'Library'}.`);if(state.page===upload.root)await loadFiles();
 }catch(error){if(modal.dataset.upload==='active'&&modal.open)showModal('Upload stopped',`<div class="error-box">${esc(error.message)}</div>`);else toast(error.message,true);}
 finally{if(upload.id&&!upload.committed)await api(`/uploads/${upload.id}`,{method:'DELETE'}).catch(()=>{});state.upload=null;delete modal.dataset.upload;}
}
document.addEventListener('dragenter',event=>{if(externalFiles(event)){event.preventDefault();state.systemDragDepth=(state.systemDragDepth||0)+1;showSystemDrop(event);}});
document.addEventListener('dragover',event=>{if(externalFiles(event)){event.preventDefault();event.dataTransfer.dropEffect=['library','inbox'].includes(state.page)?'copy':'none';showSystemDrop(event);}});
document.addEventListener('dragleave',event=>{if(externalFiles(event)){if(!event.relatedTarget&&(event.clientX<=0||event.clientY<=0||event.clientX>=innerWidth||event.clientY>=innerHeight)){clearSystemDrop();return;}state.systemDragDepth=Math.max(0,(state.systemDragDepth||0)-1);if(!state.systemDragDepth)clearSystemDrop();}});
document.addEventListener('drop',event=>{
 if(!externalFiles(event))return;event.preventDefault();event.stopImmediatePropagation();
 const target=event.target.closest('[data-drop-path]'),location={root:root(),path:target?.dataset.dropPath??state.path};
 // Capture entries and Files synchronously: the drag data store closes after drop.
 const sources=[...(event.dataTransfer.items||[])].filter(item=>item.kind==='file').map(item=>({entry:item.getAsEntry?.()||item.webkitGetAsEntry?.(),file:item.getAsFile?.()}));const fallback=[...(event.dataTransfer.files||[])];clearSystemDrop();
 if(!['library','inbox'].includes(state.page)){toast('Open Library or Inbox to upload files.',true);return;}
 toast('Reading dropped files and folders…');readDropped(sources,fallback).then(({files,directories})=>startUpload(files,directories,location)).catch(error=>toast(error.message,true));
},true);
document.addEventListener('keydown',event=>{if(event.key==='Escape')clearSystemDrop();});
window.addEventListener('blur',clearSystemDrop);
document.addEventListener('dragstart',event=>{
 const element=event.target.closest('[data-select][draggable="true"]');if(!element||!['library','inbox'].includes(state.page))return;
 const entry=state.entries.find(item=>item.path===element.dataset.select);if(!entry)return;
 state.drag={...entry,root:root()};event.dataTransfer.effectAllowed='move';
 event.dataTransfer.setData('application/x-meandmymusic',JSON.stringify({root:root(),path:entry.path}));event.dataTransfer.setData('text/plain',entry.name);
 document.body.classList.add('is-dragging');
});
document.addEventListener('dragover',event=>{
 if(!state.drag)return;const target=event.target.closest('[data-drop-path]');
 if(!target||!dragCanVisit(target.dataset.dropPath)){cancelDragHover();return;}
 event.preventDefault();event.dataTransfer.dropEffect=validDrop(target.dataset.dropPath)?'move':'none';
 const path=target.dataset.dropPath,key=path;
 if(state.dragHoverKey===key)return;
 cancelDragHover();state.dragHoverKey=key;target.classList.add('drop-target');
 if(path!==state.path){state.dragHoverTimer=setTimeout(()=>{
  if(state.drag&&state.dragHoverKey===key){cancelDragHover();openFolder(path).catch(error=>{toast(error.message,true);finishDrag();});}
 },650);}
});
document.addEventListener('dragleave',event=>{
 if(!state.drag)return;const target=event.target.closest('[data-drop-path]');
 if(!target||target.dataset.dropPath!==state.dragHoverKey)return;
 const next=document.elementFromPoint?.(event.clientX,event.clientY)?.closest('[data-drop-path]');
 if(next?.dataset.dropPath===state.dragHoverKey)return;
 if(!event.relatedTarget||!target.contains(event.relatedTarget))cancelDragHover();
});
document.addEventListener('drop',async event=>{
 if(!state.drag)return;const target=event.target.closest('[data-drop-path]');event.preventDefault();
 if(!target||!validDrop(target.dataset.dropPath)){finishDrag();return;}
 const source=state.drag,destination=join(target.dataset.dropPath,source.name);finishDrag(false);
 try{toast('Moving '+source.name+'…');await api('/move',{method:'POST',body:{root:source.root,source:source.path,destination}});state.selected=null;await loadFiles();toast('Moved '+source.name);}
 catch(error){renderFiles();toast(error.message,true);}
});
document.addEventListener('dragend',()=>{if(state.drag)finishDrag();});
document.addEventListener('change',async event=>{
 if(event.target.id==='soulseek-mode'){state.searchMode=event.target.value;const help=document.querySelector('#soulseek-help');if(help)help.textContent=searchModeHelp();}
 if(['search-format','search-sort','search-slots'].includes(event.target.id)){if(event.target.id==='search-format')state.searchFormat=event.target.value;else if(event.target.id==='search-sort')state.searchSort=event.target.value;else state.searchSlots=event.target.checked;state.searchLimit=25;renderSearchResults();}
 if(event.target.matches('#upload-files-input,#upload-folder-input')){const files=[...event.target.files].map(file=>({file,path:file.webkitRelativePath||file.name}));event.target.value='';await startUpload(files,[]);return;}
 if(event.target.id==='delete-inbox-after-import'){state.preferenceEdited=true;const input=event.target,old=state.preferences.delete_inbox_after_import;input.disabled=true;try{state.preferences=await api('/preferences',{method:'PATCH',body:{delete_inbox_after_import:input.checked}});toast(state.preferences.delete_inbox_after_import?'Inbox cleanup enabled. New previews will show the deletion.':'Inbox cleanup disabled.');}catch(error){input.checked=old;toast(error.message,true);}finally{input.disabled=false;}return;}
 if(event.target.id==='transfer-sort'){state.transferSort=event.target.value;renderTransfers();}
 if(event.target.id==='transfer-filter'){state.transferFilter=event.target.value;renderTransfers();}
 if(event.target.id==='history-filter'){state.historyFilter=event.target.value;renderHistory();}
 if(event.target.matches('[data-theme-picker]')){const value=event.target.value;if(!themes[value])return;applyMusicTheme(value);try{localStorage.setItem('mmm-theme',value);}catch{}document.querySelectorAll('[data-theme-picker]').forEach(select=>select.value=value);}
});
document.addEventListener('keydown',event=>{
 if(modal.open||event.target.matches('input,textarea,select'))return;
 if(event.key==='Delete'&&state.selected&&['library','inbox'].includes(state.page)){event.preventDefault();deleteDialog();}
});
document.addEventListener('click',async event=>{
 const button=event.target.closest('button,[data-select]');if(!button)return;
 try{
  if(button.hasAttribute('data-picker-path')){await openMovePicker(button.dataset.pickerPath);return;}
  if(button.dataset.nav){await navigate(button.dataset.nav);return;}
  if(button.dataset.musicAiResume){button.disabled=true;state.musicAiBusy=true;try{await api(`/music-ai/tasks/${encodeURIComponent(button.dataset.musicAiResume)}/resume`,{method:'POST'});await loadMusicAi();}finally{state.musicAiBusy=false;renderMusicAi();}return;}
  if(button.hasAttribute('data-path')){await openFolder(button.dataset.path);return;}
  if(button.dataset.open){await openFolder(button.dataset.open);return;}
  if(button.dataset.play){playFile(button.dataset.play);return;}
  if(button.dataset.select){selectFile(button.dataset.select);return;}
  if(button.dataset.downloadTree){event.preventDefault();button.disabled=true;const node=state.searchNodes.get(button.dataset.downloadTree);if(node)await downloadFiles(node,node.files);return;}
  if(button.dataset.downloadFile){event.preventDefault();button.disabled=true;const [g,f]=button.dataset.downloadFile.split(':').map(Number);await downloadFiles(state.groups[g],[state.groups[g].files[f]]);return;}
  if(button.dataset.cancelId){button.disabled=true;await api(`/soulseek/downloads/${encodeURIComponent(button.dataset.cancelUser)}/${button.dataset.cancelId}`,{method:'DELETE'});await loadTransfers(true);return;}
  if(button.dataset.cancelFolder){await cancelTransferFolder(button.dataset.cancelFolder);return;}
  if(button.hasAttribute('data-manual-back')){manualImportDialog(button.dataset.manualBack,button.dataset.manualTarget);return;}
  if(button.hasAttribute('data-match-again')){matchDialog(button.dataset.matchAgain,false);return;}
  if(button.dataset.release){button.disabled=true;await makePreview(button.dataset.release);return;}
  if(button.dataset.applyPlan){button.disabled=true;const job=await api(`/imports/${button.dataset.applyPlan}/apply`,{method:'POST'});showModal('Importing album',`<div class="loading"><span class="spinner"></span>Writing tags and copying files…</div><p>You can close this window and follow progress in Tasks.</p>`);modal.dataset.jobId=job.id;watchJob(job.id);return;}
  if(button.dataset.cancelJob){button.disabled=true;await api(`/jobs/${button.dataset.cancelJob}/cancel`,{method:'POST'});if(modal.open)modal.close();toast('Task cancelled.');if(state.page==='jobs')await loadJobs();return;}
  if(button.dataset.showPlan){const job=await api(`/jobs/${button.dataset.showPlan}`);if(job.status==='ready'){if(job.kind==='match'&&!job.result?.plan)matchDialog(job.source||job.result.source,!job.result.preview_error);else renderPlan(job);}else toast('This preview was already applied or has expired.',true);return;}
  if(button.dataset.undo){button.disabled=true;await api(`/history/${button.dataset.undo}/undo`,{method:'POST'});toast('Operation undone');await loadHistory();return;}
  const action=button.dataset.action;
  if(['new-folder','rename','move'].includes(action))fileDialog(action);
  else if(action==='delete')deleteDialog();
  else if(action==='download-library')downloadLibraryItem(state.selected);
  else if(action==='download-current-folder'&&state.path)downloadLibraryItem({directory:true,path:state.path,name:basename(state.path)});
  else if(action==='confirm-delete')await confirmDelete(button);
  else if(action==='confirm-move')await confirmMove(button);
  else if(action==='deselect'){state.selected=null;renderFileActions();renderInspector();document.querySelectorAll('.selected').forEach(el=>el.classList.remove('selected'));}
  else if(action==='upload-files'){button.closest('details').open=false;document.querySelector('#upload-files-input').click();}
  else if(action==='upload-folder'){button.closest('details').open=false;const input=document.querySelector('#upload-folder-input');if('webkitdirectory' in input)input.click();else toast('This browser cannot select folders. Try dragging a folder from your desktop.',true);}
  else if(action==='cancel-upload'){if(state.upload){state.upload.cancelled=true;state.upload.xhr?.abort();if(modal.dataset.upload==='active')modal.close();}}
  else if(action==='add-to-library')manualImportDialog();
  else if(action==='confirm-manual')await confirmManual(button);
  else if(action==='match')matchDialog();
  else if(action==='match-all'){button.disabled=true;const result=await api('/musicbrainz/match-all',{method:'POST',body:{path:state.path}});toast(`${result.queued} albums queued. ${result.skipped_imported} imported · ${result.skipped_matched} already matched · ${result.active} already queued.`);if(result.queued||result.active)await navigate('jobs');else await loadFiles();}
  else if(action==='close-modal')modal.close();
  else if(action==='reload')await navigate(state.page,true);
  else if(action==='more-library-results')await runLibrarySearch(true);
  else if(action==='retry-library-search')await runLibrarySearch();
  else if(action==='open-containing-folder'&&state.selected)await openFolder(parentPath(state.selected.path));
  else if(action==='view-grid'||action==='view-list'){state.view=action==='view-grid'?'grid':'list';renderFileList();}
  else if(action==='dismiss-notice')button.closest('.download-notice')?.remove();
  else if(action==='clear-downloads'){button.disabled=true;await api('/soulseek/downloads/completed',{method:'DELETE'});await loadTransfers(true);toast('Finished downloads cleared. Files remain in Inbox.');}
  else if(action==='clear-jobs'){button.disabled=true;const result=await api('/jobs',{method:'DELETE'});await loadJobs();toast(`${result.cleared} finished tasks cleared.`);}
  else if(action==='enable-notifications'){await Notification.requestPermission();renderSettings();}
  else if(action==='logout'){await api('/logout',{method:'POST'});showLogin();}
  else if(action==='close-player'){document.querySelector('#player-slot').innerHTML='';state.player=null;}
  else if(action==='refresh-system'){button.disabled=true;state.system=await api('/system');await refreshAccount();updateStatus();renderSettings();}
  else if(action==='soulseek-auth-login'||action==='soulseek-auth-register'){state.authMode=action.endsWith('register')?'register':'login';renderAccountPanel();}
  else if(action==='soulseek-refresh'){await refreshAccount();}
  else if(action==='soulseek-logout'){button.disabled=true;await api('/soulseek/auth/logout',{method:'POST'});await refreshAccount();toast('Signed out of Soulseek.');}
  else if(action==='soulseek-forget'){button.disabled=true;await api('/soulseek/auth/saved',{method:'DELETE'});await refreshAccount();toast('Saved account removed.');}
  else if(action==='soulseek-reconnect'){button.disabled=true;state.accountBusy=true;try{await api('/soulseek/auth/reconnect',{method:'POST'});}finally{state.accountBusy=false;await refreshAccount();}}
  else if(action==='stop-search')await stopSearch();
  else if(action==='retry-search'){if(state.searchId&&!state.searchFailedTerminal){invalidateSearch();state.searchDone=false;state.searchError=null;state.searchPhase='searching';state.searchFinishWaitStarted=null;renderSearchStatus();await pollSearch();}else await startSearch(state.searchQuery);}
  else if(action==='clear-search-filters'){clearTimeout(state.searchFilterTimer);state.searchFilter='';state.searchFormat='all';state.searchSlots=false;state.searchLimit=25;document.querySelector('#search-filter').value='';document.querySelector('#search-format').value='all';document.querySelector('#search-slots').checked=false;renderSearchResults();}
  else if(action==='more-search-results'){state.searchLimit+=25;renderSearchResults();}
 }catch(error){toast(error.message,true);}finally{if(button.isConnected)button.disabled=false;}
});
document.addEventListener('submit',async event=>{
 event.preventDefault();const form=event.target;const values=new FormData(form);const submit=document.querySelector(`[form="${form.id}"]`)||form.querySelector('button[type="submit"]');if(submit)submit.disabled=true;
 try{
  if(form.id==='login-form'){await api('/login',{method:'POST',body:{password:values.get('password')}});shell();}
  else if(form.id==='music-ai-form'){
   if(state.musicAiBusy)return;
   const epoch=state.musicAiEpoch;
   const request=String(values.get('request')||'').trim();if(!request||request.length>2000)throw new Error('Enter an artist or album.');
   state.musicAiRequest=request;state.musicAiSubmitError='';state.musicAiBusy=true;const button=form.querySelector('button[type="submit"]');if(button)button.disabled=true;
   try{await api('/music-ai/tasks',{method:'POST',body:{request}});if(epoch!==state.musicAiEpoch||state.page!=='music-ai')return;state.musicAiRequest='';const input=document.querySelector('#music-ai-request');if(input)input.value='';await loadMusicAi();}
   catch(error){if(epoch===state.musicAiEpoch&&state.page==='music-ai'){state.musicAiSubmitError=error.message;state.musicAiRequest=request;}}
   finally{state.musicAiBusy=false;renderMusicAi();if(epoch===state.musicAiEpoch)document.querySelector('#music-ai-request')?.focus();}
  }
  else if(form.id==='soulseek-account-form'){
   const mode=form.dataset.mode;const body={username:String(values.get('username')).trim(),password:String(values.get('soulseek_password')),remember:values.get('remember')==='on'};
   if(mode==='register'){body.password_confirm=String(values.get('password_confirm'));if(body.password!==body.password_confirm)throw new Error('Passwords do not match');}
   state.accountBusy=true;document.querySelector('#soulseek-account-error').textContent='Connecting to Soulseek. This may take up to a minute…';
   try{const result=await api(`/soulseek/auth/${mode}`,{method:'POST',body});if(result.logged_in!==true)throw new Error('The server did not confirm login');toast(result.message||'Soulseek login confirmed.');}
   finally{state.accountBusy=false;form.querySelectorAll('input[type="password"]').forEach(input=>input.value='');await refreshAccount();}
  }
  else if(form.id==='picker-new-folder'){const name=String(values.get('folder')).trim();if(!name||['.','..'].includes(name)||/[\\/]/.test(name))throw new Error('Enter a folder name without path separators');const path=join(state.moveDestination,name);await api('/folders',{method:'POST',body:{root:'library',path}});await openMovePicker(path);}
  else if(form.id==='file-operation'){
   const value=String(values.get('value')).trim(),mode=form.dataset.mode;
   if(!value)throw new Error('Enter a name');
   if(mode!=='move'&&(value.includes('/')||value.includes('\\')||value==='.'||value==='..'))throw new Error('A name cannot contain path separators');
   if(mode==='new-folder')await api('/folders',{method:'POST',body:{root:root(),path:join(state.path,value)}});
   else await api('/move',{method:'POST',body:{root:root(),source:state.selected.path,destination:mode==='rename'?join(parentPath(state.selected.path),value):value}});
   modal.close();state.selected=null;await loadFiles();toast('Done.');
  }
  else if(form.id==='soulseek-form'){
   await startSearch(values.get('query'),values.get('mode')||state.searchMode);
  }
  else if(form.id==='release-form')await searchReleases(String(values.get('artist')).trim(),String(values.get('album')).trim());
  else if(form.id==='mbid-form'){const match=String(values.get('mbid')).match(/(?:^|release\/)([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:$|[?#/])/i);if(!match)throw new Error('Enter a valid release MBID or MusicBrainz release URL');await makePreview(match[1]);}
 }catch(error){if(form.id==='login-form'){const el=document.querySelector('#login-error');if(el)el.textContent=error.message;}else if(form.id==='soulseek-account-form'){const el=document.querySelector('#soulseek-account-error');if(el)el.textContent=error.message+(error.connection?` [${error.connection.code}] ${error.connection.hint||''}`:'');toast(error.message,true);}else if(form.id==='file-operation'){const el=document.querySelector('#file-operation-error');if(el)el.textContent=error.message;}else toast(error.message,true);}
 finally{if(submit?.isConnected)submit.disabled=false;}
});
api('/session').then(shell).catch(()=>showLogin());
