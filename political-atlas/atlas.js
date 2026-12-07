'use strict';
// Fixed scale: x=-100 progressive, x=+100 conservative; y=+100 liberal, y=-100 illiberal.
// Editorial coordinates; sources support descriptions, not numerical scores.
const START_YEAR=1950, END_YEAR=new Date().getFullYear();
const entries=[];
function positionAt(entry,year){
 if(year<entry.startYear||(entry.endYear!=null&&year>entry.endYear))return null;
 if(entry.anchored)return {...entry.position};
 return {...(entry.yearPositions?.[year]||entry.position)};
}
let selected='postliberalism',year=END_YEAR,timer=null;

function entryKindVisible(entry){return entry.kind==='idea';}
let activeView='atlas',genealogyController=null,genealogyData=null,spectrumsData=null,spectrumsController=null;
let editMode=false, canEdit=false, draft=null, dirty=false, saving=false, dragging=false;
let datasetRevision=0,datasetLoaded=false,importing=false;
let pageCopy=Object.fromEntries([...document.querySelectorAll('[data-copy]')].map(node=>[node.dataset.copy,node.textContent]));
const revisions=new Map();
const $=id=>document.getElementById(id);
const escapeHtml=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const signed=n=>n>0?`+${n}`:String(n);
function selectEntry(id){if(saving||importing)return;const e=entries.find(e=>e.id===id);if(!e||!positionAt(e,year))throw new Error('This entry is not visible in the selected year.');if(editMode&&id===selected)return;if(editMode&&dirty){setEditStatus('Save or reset this entry before selecting another.');return;}selected=id;render();if(editMode)fillForm();}
function renderDetail(e){
 if(!e){$('detail').innerHTML='<h2>No entries shown</h2><p class="body-copy">Choose another year to see the ideas on the map.</p>';return;}
 const pos=positionAt(e,year);
 $('detail').style.setProperty('--point-color',e.color);
 $('detail').innerHTML=`<div class="idea-mark" aria-hidden="true">${escapeHtml(e.mark)}</div><h2>${escapeHtml(e.name)}</h2><p class="tradition">${escapeHtml(e.tradition)}</p><div class="badges"><span class="badge">${escapeHtml(e.kind[0].toUpperCase()+e.kind.slice(1))}</span><span class="badge anchor">${e.anchored?'Fixed reference':'Historical position'}</span></div><p class="coordinate-readout">${year} coordinates: horizontal ${signed(pos.x)}, vertical ${signed(pos.y)} <small>Scale: −100 to +100</small></p><h3>The basic idea</h3><p class="body-copy">${escapeHtml(e.reasoning)}</p>${e.caveat?`<p class="caveat">${escapeHtml(e.caveat)}</p>`:''}<div class="origin-detail"><strong>${e.startYear}</strong><span>${escapeHtml(e.origin)}</span></div><h3>Read more</h3><div class="source-links">${e.sources.map(s=>`<a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.title)}</a>`).join('')}</div>`;
}
function render(){
 $('year-output').value=year;$('year').value=year;$('year').setAttribute('aria-valuetext',String(year));$('year').style.setProperty('--progress',`${100*(year-START_YEAR)/(END_YEAR-START_YEAR)}%`);$('era').textContent=year===END_YEAR?'Present year':'Historical view';$('detail-year').textContent=year;
 const visible=entries.filter(entryKindVisible).map(e=>({entry:e,position:positionAt(e,year)})).filter(e=>e.position);$('visible-count').textContent=visible.length;$('plot').classList.add('compact-points');
 if(!visible.some(v=>v.entry.id===selected))selected=visible[0]?.entry.id??null;
 for(const e of entries){
  let point=document.getElementById('point-'+e.id);
  if(!point){point=document.createElement('button');point.id='point-'+e.id;point.type='button';point.innerHTML=`<span class="dot" aria-hidden="true"></span><span class="point-label">${escapeHtml(e.name)}<small>${e.anchored?'Fixed reference':escapeHtml(e.kind)}</small></span>`;point.style.setProperty('--point-color',e.color);point.addEventListener('click',()=>selectEntry(e.id));point.addEventListener('pointerdown',event=>startDrag(event,e.id));point.addEventListener('pointermove',moveDrag);point.addEventListener('pointerup',endDrag);point.addEventListener('pointercancel',endDrag);$('points').append(point);}
  const pos=entryKindVisible(e)?positionAt(editMode&&draft&&e.id===selected?draft:e,year):null;point.hidden=!pos;point.style.display=pos?'flex':'none';point.className=`point ${e.kind==='organization'?'organization':''} ${e.labelSide==='left'?'label-left':''} ${e.id===selected?'selected':''}`;point.querySelector('.point-label').innerHTML=`${escapeHtml(e.name)}<small>${e.anchored?'Fixed reference':escapeHtml(e.kind)}</small>`;point.setAttribute('aria-pressed',String(e.id===selected));point.setAttribute('aria-label',`${e.name}, ${e.tradition}, ${year}. ${e.anchored?'Fixed reference.':'Historical position.'}`);
  point.style.setProperty('--point-color',e.color);point.querySelector('.dot').textContent=e.mark;
  if(pos){point.style.left=`${(pos.x+100)/2}%`;point.style.top=`${(100-pos.y)/2}%`;}
 }
 // Keep selector buttons stable so keyboard focus survives timeline updates and clicks.
 for(const e of entries){
  let button=document.getElementById('reference-'+e.id);
  if(!button){button=document.createElement('button');button.id='reference-'+e.id;button.type='button';button.style.setProperty('--point-color',e.color);button.innerHTML=`<span class="mini-dot" aria-hidden="true"></span><span><strong>${escapeHtml(e.name)}</strong><small>${e.anchored?'Fixed reference':'Historical entry'} · ${e.startYear} landmark</small></span><span class="anchor-symbol" aria-hidden="true">${e.anchored?'⚓':''}</span>`;button.addEventListener('click',()=>selectEntry(e.id));$('reference-list').append(button);}
  button.style.setProperty('--point-color',e.color);
  button.hidden=!entryKindVisible(e)||!positionAt(e,year);button.style.display=button.hidden?'none':'flex';button.className='reference-item'+(selected===e.id?' active':'')+(e.kind==='organization'?' organization':'');button.querySelector('strong').textContent=e.name;button.querySelector('small').textContent=`${e.kind==='organization'?'Organization · founded':e.anchored?'Fixed reference · landmark':'Idea · landmark'} ${e.startYear}`;button.setAttribute('aria-pressed',String(selected===e.id));
 }
 renderDetail(entries.find(e=>e.id===selected));
 editForm.hidden=!editMode||!selected;$('detail').hidden=editMode&&Boolean(selected);
 renderHistory();
}
const editForm=$('edit-form');
function field(name){return editForm.elements.namedItem(name);}
function setEditStatus(message){$('edit-status').textContent=message;}
function fillForm(){
 const e=entries.find(e=>e.id===selected);if(!e){draft=null;dirty=false;editForm.reset();return;}
 draft=structuredClone(e);dirty=false;$('edit-title').textContent=e.name;
 for(const key of ['name','tradition','origin','reasoning','caveat','startYear'])field(key).value=e[key];
 const pos=positionAt(e,year);field('x').value=pos.x;field('y').value=pos.y;
 $('coordinate-year').textContent=e.anchored?'All years':String(year);
 $('coordinate-note').textContent=e.anchored?'This anchor keeps the same position across the timeline.':'This coordinate belongs to '+year+' only. Save, then move the timeline to edit another year.';
 field('sources').value=e.sources.map(s=>`${s.title} | ${s.url}`).join('\n');setEditStatus('');
}
function setEditMode(value){
 if(importing||saving)return;
 if(value&&!canEdit)return;
 if(value&&spectrumsController?.isDirty()){setEditStatus('Save or discard your Spectrums draft before editing the Map.');return;}
 if(!value&&dirty&&!window.confirm('Discard unsaved changes?'))return;
 editMode=value;draft=null;dirty=false;document.body.classList.toggle('edit-mode',value);
 $('mode-toggle').textContent=value?'View map':'Edit map';$('mode-toggle').setAttribute('aria-pressed',String(value));
 $('detail').hidden=value;editForm.hidden=!value;$('year').disabled=false;$('play').disabled=value;
 if(value){stopPlayback();fillForm();}render();
}
function startDrag(event,id){
 if(!editMode||saving||importing)return;
 if(id!==selected)selectEntry(id);
 if(id!==selected)return;
 dragging=true;event.currentTarget.setPointerCapture(event.pointerId);event.preventDefault();
 moveDrag(event);
}
function moveDrag(event){
 if(!dragging||!editMode||!draft)return;
 const rect=$('plot').getBoundingClientRect();
 const clamp=v=>Math.max(-100,Math.min(100,Math.round(v)));
 const pos={x:clamp(200*(event.clientX-rect.left)/rect.width-100),y:clamp(100-200*(event.clientY-rect.top)/rect.height)};
 setDraftPosition(pos);field('x').value=pos.x;field('y').value=pos.y;
 dirty=true;setEditStatus('Position changed. Save to publish.');render();
}
function endDrag(){dragging=false;}
function setDraftPosition(pos){if(draft.anchored)draft.position=pos;else draft.yearPositions[year]=pos;}
function readForm(){
 const e=structuredClone(draft);
 for(const key of ['name','tradition','origin','reasoning','caveat'])e[key]=field(key).value.trim();
 if(e.name!==entries.find(item=>item.id===e.id).name)e.short=e.name.slice(0,55);
 e.startYear=Number(field('startYear').value);
 const pos={x:Number(field('x').value),y:Number(field('y').value)};
 if(e.anchored)e.position=pos;else e.yearPositions[year]=pos;
 e.sources=field('sources').value.split('\n').map(line=>line.trim()).filter(Boolean).map(line=>{
  const cut=line.indexOf('|');if(cut<1)throw new Error('Each source needs a title, a |, and an HTTPS URL.');
  const title=line.slice(0,cut).trim(),url=line.slice(cut+1).trim();
  if(!title||!url.startsWith('https://'))throw new Error('Each source needs a title and an HTTPS URL.');
  try{new URL(url);}catch{throw new Error('Check the source URLs.');}
  return {title,url};
 });
 if(!e.sources.length)throw new Error('Add at least one source.');
 if(!Number.isInteger(e.startYear)||e.startYear<1||e.startYear>END_YEAR)throw new Error(`The first visible year must be no later than ${END_YEAR}.`);
 if(e.startYear>year)throw new Error('The first visible year cannot be later than the selected year.');
 for(const value of Object.values(pos))if(!Number.isInteger(value)||value< -100||value>100)throw new Error('Coordinates must be whole numbers between −100 and +100.');
 for(const datedYear of Object.keys(e.yearPositions))if(Number(datedYear)<e.startYear)delete e.yearPositions[datedYear];
 return e;
}
function entryPayload(e){const {id,name,short,kind,anchored,color,mark,labelSide,tradition,origin,reasoning,caveat,startYear,position,yearPositions,sources}=e;return {schemaVersion:3,id,name,short,kind,anchored,color,mark,labelSide,tradition,origin,reasoning,caveat,startYear,position,yearPositions,sources};}
editForm.addEventListener('input',event=>{
 dirty=true;
 if(['x','y'].includes(event.target.name)&&draft){
  const x=Number(field('x').value),y=Number(field('y').value);
  if(Number.isInteger(x)&&Number.isInteger(y)&&Math.abs(x)<=100&&Math.abs(y)<=100){setDraftPosition({x,y});render();}
 }
 setEditStatus('Unsaved changes.');
});
editForm.addEventListener('submit',async event=>{
 event.preventDefault();if(saving||importing||!canEdit)return;
 let updated;try{updated=readForm();}catch(error){setEditStatus(error.message);return;}
 saving=true;$('save-edit').disabled=true;setEditStatus('Saving…');
 try{
  const response=await fetch('/api/entries',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({entry:entryPayload(updated),baseRevision:datasetRevision})});
  const data=await response.json();
  if(!response.ok)throw new Error(data.error||'Could not save this entry.');
  datasetRevision=data.revision;for(const e of entries)revisions.set(e.id,data.revision);
  Object.assign(entries.find(e=>e.id===updated.id),entryPayload(updated));
  dirty=false;draft=structuredClone(updated);year=Math.max(year,updated.startYear);render();fillForm();setEditStatus('Saved. The map now shows this version.');
 }catch(error){setEditStatus(error.message||'Could not save. Your draft is still here.');}
 finally{saving=false;$('save-edit').disabled=false;}
});
$('delete-entry').addEventListener('click',async()=>{
 if(!editMode||!canEdit||!datasetLoaded||saving||importing)return;
 const entry=entries.find(e=>e.id===selected);if(!entry)return;
 if(!window.confirm(`Delete “${entry.name}”?\n\nThis removes the entry from all Map years, the Timeline, and future Excel downloads.${dirty?' Unsaved changes to this entry will also be discarded.':''}`))return;
 saving=true;editForm.inert=true;$('mode-toggle').disabled=true;$('year').disabled=true;
 $('delete-entry').disabled=true;setEditStatus('Deleting…');
 try{
  const response=await fetch('/api/entries',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:entry.id,baseRevision:datasetRevision})});
  const data=await response.json();if(!response.ok)throw new Error(data.error||'Could not delete this entry.');
  if(!data.entries.some(e=>positionAt(e,year))&&data.entries.length)year=Math.max(START_YEAR,Math.min(...data.entries.map(e=>e.startYear)));
  replaceDataset(data);revisions.delete(entry.id);
  const message=`Deleted “${entry.name}” from the Map and Timeline.`;
  setEditStatus(message);$('workbook-status').textContent=message;
 }catch(error){setEditStatus(error.message||'Could not delete this entry.');}
 finally{saving=false;editForm.inert=false;$('mode-toggle').disabled=false;$('year').disabled=false;$('delete-entry').disabled=false;}
});
$('cancel-edit').addEventListener('click',()=>{fillForm();render();setEditStatus('Changes reset to the saved version.');});
$('mode-toggle').addEventListener('click',()=>setEditMode(!editMode));
function applyPageCopy(){
 for(const node of document.querySelectorAll('[data-copy]'))if(node.dataset.copy in pageCopy)node.textContent=pageCopy[node.dataset.copy];
 document.querySelector('footer span:first-child').textContent=pageCopy['site.brand'];
 const labels={'.upper-left':['atlas.axisLeft','atlas.axisTop'],'.upper-right':['atlas.axisRight','atlas.axisTop'],'.lower-left':['atlas.axisLeft','atlas.axisBottom'],'.lower-right':['atlas.axisRight','atlas.axisBottom']};
 for(const [selector,[x,y]] of Object.entries(labels))document.querySelector(selector).innerHTML=`${escapeHtml(pageCopy[x])}<br>+ ${escapeHtml(pageCopy[y].toLowerCase())}`;
}
function replaceDataset(data){
 entries.splice(0,entries.length,...data.entries);pageCopy={...data.copy};datasetRevision=data.revision;datasetLoaded=true;
 for(const e of entries)revisions.set(e.id,datasetRevision);
 $('points').replaceChildren();$('reference-list').replaceChildren();genealogyData=data.genealogy??genealogyData;spectrumsData=data.spectrums??spectrumsData;spectrumsController?.setDataset(data);
 draft=null;dirty=false;applyPageCopy();render();if(editMode)fillForm();
}
async function loadPublishedDataset() {
 const response = await fetch(new URL('./dataset.json', import.meta.url));
 if (!response.ok) throw new Error('Atlas data could not load.');
 replaceDataset(await response.json());
}
function stopPlayback(){if(timer)clearInterval(timer);timer=null;$('play').querySelector('span').textContent='Play';$('play').setAttribute('aria-label','Play timeline');$('play').querySelector('path').setAttribute('d','M8 5v14l11-7z');}
function setYear(value){if(saving||importing)return getState();if(!Number.isInteger(value)||value<START_YEAR||value>END_YEAR)throw new Error(`Year must be an integer from ${START_YEAR} to ${END_YEAR}.`);if(editMode&&dirty){$('year').value=year;setEditStatus('Save or reset this year before moving the timeline.');return getState();}year=value;render();if(editMode)fillForm();return getState();}
function getState(){return {year,selected,entries:entries.filter(entryKindVisible).map(e=>({id:e.id,name:e.name,kind:e.kind,anchored:e.anchored,position:positionAt(e,year)})).filter(e=>e.position)};}
$('year').max=END_YEAR;$('present-tick').textContent=`${END_YEAR} · PRESENT`;
$('year').addEventListener('input',e=>{stopPlayback();setYear(Number(e.target.value));});
$('play').addEventListener('click',()=>{if(timer)return stopPlayback();if(year===END_YEAR)setYear(START_YEAR);$('play').querySelector('span').textContent='Pause';$('play').setAttribute('aria-label','Pause timeline');$('play').querySelector('path').setAttribute('d','M6 5h4v14H6zM14 5h4v14h-4z');timer=setInterval(()=>{setYear(Math.min(END_YEAR,year+1));if(year===END_YEAR)stopPlayback();},220);});

// The genealogy shares saved entries and sources with the Atlas.
function renderHistory(){genealogyController?.render();}
function openGenealogyEntryOnAtlas(id){
 const entry=entries.find(e=>e.id===id);if(!entry)return;
 setView('atlas');
 if(editMode&&dirty){setEditStatus('Save or reset this entry before opening another.');return;}
 setYear(Math.max(START_YEAR,Math.min(END_YEAR,entry.startYear)));selectEntry(id);$('atlas-tab').focus();
}
function setView(view,updateHash=true){
 if(!['atlas','spectrums','timeline'].includes(view))return;
 stopPlayback();if(view!=='timeline')genealogyController?.stop();activeView=view;
 for(const name of ['atlas','spectrums','timeline']){
  const current=name===view;
  $(name+'-tab').setAttribute('aria-selected',String(current));
  $(name+'-tab').tabIndex=current?0:-1;
  $(name+'-panel').hidden=!current;
 }
 $('mode-toggle').hidden=!canEdit||view!=='atlas';
 if(view==='timeline')renderHistory();
 if(view==='spectrums')spectrumsController?.render();
 if(updateHash)window.history.replaceState(null,'','#'+view);
}
for(const name of ['atlas','spectrums','timeline']){
 $(name+'-tab').addEventListener('click',()=>setView(name));
 $(name+'-tab').addEventListener('keydown',event=>{
  if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
  event.preventDefault();
  const views=['atlas','spectrums','timeline'];const next=event.key==='Home'?'atlas':event.key==='End'?'timeline':views[(views.indexOf(name)+(event.key==='ArrowRight'?1:2))%3];
  setView(next);$(next+'-tab').focus();
 });
}
window.addEventListener('hashchange',()=>{if(location.hash==='#atlas-reading')return;setView(['#timeline','#spectrums'].includes(location.hash)?location.hash.slice(1):'atlas',false);});

document.addEventListener('visibilitychange',()=>{if(document.hidden)stopPlayback();});render();setView(['#timeline','#spectrums'].includes(location.hash)?location.hash.slice(1):'atlas',false);await loadPublishedDataset().catch(() => {
 const notice = document.createElement('p');
 notice.className = 'load-warning';
 notice.textContent = 'Atlas data could not load. Reload to try again.';
 document.querySelector('.workspace-heading').after(notice);
});
Promise.all([import('./genealogy-ui.js'),fetch('./genealogy-defaults.json').then(response=>{if(!response.ok)throw new Error('Genealogy data unavailable');return response.json();})]).then(([{initializeGenealogy},defaults])=>{
 if(!genealogyData){const ids=new Set(entries.map(e=>e.id));genealogyData={...defaults,relationships:defaults.relationships.filter(r=>ids.has(r.from)&&ids.has(r.to)),profiles:defaults.profiles.filter(p=>ids.has(p.entryId))};}
 genealogyController=initializeGenealogy({getDataset:()=>({entries,copy:pageCopy,genealogy:genealogyData}),openAtlas:openGenealogyEntryOnAtlas});
}).catch(()=>{$('genealogy-canvas').textContent='The genealogy could not load. Reload to try again.';});
import('./spectrums-ui.js').then(({initializeSpectrums})=>{
 spectrumsController=initializeSpectrums({
  getDataset:()=>({entries,spectrums:spectrumsData,revision:datasetRevision}),
  canEdit:()=>canEdit&&datasetLoaded,
  canStartEdit:()=>{if(!canEdit||!datasetLoaded||dirty||saving||importing)return false;if(editMode)setEditMode(false);return true;},
  setBusy:value=>{saving=value;$('mode-toggle').disabled=value;$('workbook-import').disabled=value;$('save-edit').disabled=value;$('delete-entry').disabled=value;},
  save:async (spectrums,baseRevision)=>{
   const response=await fetch('/api/spectrums',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({spectrums,baseRevision})});
   const result=await response.json();if(!response.ok)throw new Error(result.error||'Could not save spectrums.');
   spectrumsData=result.spectrums;datasetRevision=result.revision;return result.spectrums;
  },
 });
 if(spectrumsData)spectrumsController.setDataset({entries,spectrums:spectrumsData,revision:datasetRevision});
}).catch(()=>{$('spectrum-status').textContent='Spectrums could not load. Reload to try again.';});
// Browser agents share the same state/actions as visible controls; unsupported browsers skip it.
if(document.modelContext?.registerTool){
 const controller=new AbortController();
 const tools=[
 {name:'read_political_atlas',title:'Read the compass',description:'Read the selected year and visible political entries with editorial coordinates.',inputSchema:{type:'object',properties:{},additionalProperties:false},annotations:{readOnlyHint:true},execute:()=>getState()},
 {name:'set_atlas_year',title:'Change timeline year',description:'Move the visible timeline to a year from 1950 to the current year.',inputSchema:{type:'object',properties:{year:{type:'integer',minimum:START_YEAR,maximum:END_YEAR}},required:['year'],additionalProperties:false},annotations:{readOnlyHint:false},execute:input=>{if(!input||Object.keys(input).some(k=>k!=='year'))throw new Error('Provide only a year.');if(!Number.isInteger(input.year)||input.year<START_YEAR||input.year>END_YEAR)throw new Error('Year is outside the timeline.');stopPlayback();return setYear(input.year);}},
 {name:'select_atlas_entry',title:'Inspect an idea',description:'Select a visible entry and show its placement rationale and sources.',inputSchema:{type:'object',properties:{id:{type:'string'}},required:['id'],additionalProperties:false},annotations:{readOnlyHint:false},execute:input=>{if(!input||typeof input.id!=='string'||Object.keys(input).some(k=>k!=='id'))throw new Error('Provide only a valid entry ID.');selectEntry(input.id);return getState();}}
 ];
 for(const tool of tools){try{Promise.resolve(document.modelContext.registerTool(tool,{signal:controller.signal})).catch(()=>{});}catch{}}
 window.addEventListener('pagehide',()=>controller.abort(),{once:true});
}
