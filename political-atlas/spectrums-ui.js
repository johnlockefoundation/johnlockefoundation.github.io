import {STATUS_LABELS,percent,movePlacement,validateSpectrums} from './spectrums-model.js';
const $=id=>document.getElementById(id);
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clone=value=>structuredClone(value);
const number=value=>value>0?`+${value}`:String(value);
const rightIds=new Set(['lockean-liberalism','burkean-conservatism','traditionalist-conservatism','fusionism','libertarianism','freedom-conservatism','national-conservatism','paleoconservatism','postliberalism','catholic-integralism','protestant-christian-nationalism','common-good-constitutionalism']);
export function initializeSpectrums(runtime){
 let baseRevision=0,data=null,saved=null,editing=false,dirty=false,busy=false,selected=new Set(),axisId=null,entryId=null,undo=[],redo=[],drag=null,query='',scope='all',only=false;
 let suppressClickUntil=0;
 const panel=$('spectrums-panel'),list=$('spectrum-list'),form=$('spectrum-form');
 const field=name=>form.elements.namedItem(name);
 const entries=()=>runtime.getDataset().entries;
 const axis=()=>data?.axes.find(a=>a.id===axisId);
 const entry=()=>entries().find(e=>e.id===entryId);
 const placement=()=>axis()?.placements.find(p=>p.entryId===entryId);
 const filtered=()=>entries().filter(e=>(scope==='all'||scope==='right'&&rightIds.has(e.id)||scope===e.kind)&&(!query||e.name.toLowerCase().includes(query))&&(!only||selected.has(e.id)));
 function status(message){$('spectrum-status').textContent=message;}
 function remember(){undo.push(clone(data));if(undo.length>40)undo.shift();redo=[];}
 function changed(message='Unsaved spectrum changes.'){dirty=JSON.stringify(data)!==JSON.stringify(saved);status(message);controls();}
 function controls(){
  panel.classList.toggle('spectrum-editing',editing);$('spectrum-edit-tools').hidden=!editing;$('spectrum-edit-toggle').hidden=!runtime.canEdit();
  $('spectrum-edit-toggle').textContent=editing?'Finish editing':'Edit spectrums';$('spectrum-edit-toggle').setAttribute('aria-pressed',String(editing));
  $('spectrum-edit-toggle').disabled=busy||!data;
  $('spectrum-save').disabled=busy||!dirty;$('spectrum-reset').disabled=busy||!dirty;
  $('spectrum-undo').disabled=busy||!undo.length;$('spectrum-redo').disabled=busy||!redo.length;
  $('spectrum-add').disabled=busy||!data||data.axes.length>=40;
  $('spectrum-draft-export').disabled=busy||!data;
  $('spectrum-dirty').textContent=dirty?'Unsaved changes':'All changes saved';
  $('spectrum-inspector').hidden=!editing;$('spectrum-inspector').inert=busy;list.inert=busy;
 }
 function renderChoices(){
  $('spectrum-selection-count').textContent=selected.size?`${selected.size} selected`:'All objects shown';
  $('spectrum-clear').disabled=!selected.size;
 }
 function focusedKey(){const el=document.activeElement;return list.contains(el)?el.dataset.focus:null;}
 function renderAxes(){
  if(!data)return;
  const focus=focusedKey(),visible=filtered(),ids=new Set(visible.map(e=>e.id)),lookup=new Map(entries().map(e=>[e.id,e]));
  list.innerHTML=data.axes.map((a,index)=>{
   const placed=a.placements.filter(p=>p.status==='placed'&&ids.has(p.entryId));
   const packed=[...placed].sort((p,q)=>p.position-q.position||p.entryId.localeCompare(q.entryId));
   const explanationEntries=selected.size?visible.filter(e=>selected.has(e.id)):visible;
   const explanations=explanationEntries.map(e=>{const p=a.placements.find(v=>v.entryId===e.id);return `<div class="spectrum-reason"><strong style="--spectrum-color:${esc(e.color)}">${esc(e.name)}</strong><p>${esc(p?.note||'No assessment on this question yet.')}</p><small>${esc(STATUS_LABELS[p?.status||'unassessed'])}</small><div class="spectrum-reason-sources">${(p?.sources||[]).slice(0,2).map(s=>`<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)} ↗</a>`).join('')}</div></div>`;}).join('');
   const explanationBlock=selected.size?`<div class="spectrum-reasons">${explanations}</div>`:`<details class="spectrum-reason-details"><summary>Why these positions?</summary><div class="spectrum-reasons">${explanations}</div></details>`;
   const unplaced=visible.filter(e=>!placed.some(p=>p.entryId===e.id));
   return `<article class="spectrum-card${axisId===a.id?' spectrum-active-axis':''}" data-axis="${esc(a.id)}"><header><div><span class="spectrum-number">${String(index+1).padStart(2,'0')}</span><button type="button" class="spectrum-axis-title" data-axis-select="${esc(a.id)}" data-focus="axis-${esc(a.id)}">${esc(a.name)}</button></div><span>${placed.length} placed${editing?' · click title to edit':''}</span></header><p class="spectrum-axis-note">${esc(a.note)}</p><div class="spectrum-axis-layout"><span class="spectrum-axis-end spectrum-axis-left">${esc(a.left)}</span><div class="spectrum-plot" style="height:100px"><div class="spectrum-grid" aria-hidden="true"></div>${packed.map(p=>{
    const e=lookup.get(p.entryId),isSelected=selected.has(e.id),active=editing&&axisId===a.id&&entryId===e.id;
    const peak=p.high===p.low?50:100*(p.position-p.low)/(p.high-p.low);
    const mound=`M 0 100 C ${peak*.45} 100 ${peak*.4} 0 ${peak} 0 C ${peak+(100-peak)*.6} 0 ${peak+(100-peak)*.55} 100 100 100 Z`;
    const label=`${e.name}. ${a.name}: ${number(p.position)}, range ${number(p.low)} to ${number(p.high)}. ${editing?'Drag or use arrow keys to move.':'Click to compare.'}`;
    return `<button type="button" data-entry="${esc(e.id)}" data-part="position" data-focus="mound-${esc(a.id+'-'+e.id)}" aria-label="${esc(label)}" title="${esc(e.name)} · ${number(p.low)} … ${number(p.high)}" aria-pressed="${isSelected}" class="spectrum-range${selected.size&&!isSelected?' spectrum-dim':''}${isSelected?' spectrum-selected':''}" style="--spectrum-color:${esc(e.color)};top:16px;left:${percent(p.low)}%;width:${(p.high-p.low)/2}%" ><svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="${mound}" vector-effect="non-scaling-stroke"/></svg></button><span class="spectrum-guide${selected.size&&!isSelected?' spectrum-dim':''}${isSelected?' spectrum-selected':''}" style="--spectrum-color:${esc(e.color)};left:${percent(p.position)}%" aria-hidden="true"></span><button type="button" class="spectrum-marker${selected.size&&!isSelected?' spectrum-dim':''}${isSelected?' spectrum-selected':''}" data-entry="${esc(e.id)}" data-part="position" data-focus="${esc(a.id+'-'+e.id)}" style="--spectrum-color:${esc(e.color)};left:${percent(p.position)}%;top:3px" aria-label="${esc(label)}" aria-pressed="${isSelected}" title="${esc(e.name)} · ${number(p.low)} … ${number(p.high)}"><span>${esc(e.mark)}</span><b style="${p.position< -45?'left:0;transform:none':p.position>45?'left:auto;right:0;transform:none':''}">${esc(e.short)}</b></button>${active?['low','high'].map(part=>`<button type="button" class="spectrum-handle ${part}" data-entry="${esc(e.id)}" data-part="${part}" data-focus="${esc(a.id+'-'+e.id+'-'+part)}" style="left:${percent(p[part])}%;top:73px" aria-label="${esc(e.name+' '+(part==='low'?'minimum':'maximum')+' on '+a.name+': '+p[part]+'. Use arrow keys to resize.')}" title="Drag ${part==='low'?'minimum':'maximum'}"><span aria-hidden="true">↔</span></button>`).join(''):''}`;
   }).join('')}</div><span class="spectrum-axis-end spectrum-axis-right">${esc(a.right)}</span><div class="spectrum-scale" aria-hidden="true"><span>−100</span><span>0</span><span>+100</span></div></div>${!placed.length?'<p class="spectrum-empty">No assessed positions in this view.</p>':''}<details class="spectrum-unplaced"${selected.size&&unplaced.some(e=>selected.has(e.id))?' open':''}><summary>${unplaced.length} unplaced${unplaced.some(e=>selected.has(e.id))?' · includes selected objects':''}</summary><div>${unplaced.map(e=>{const p=a.placements.find(p=>p.entryId===e.id);return `<button type="button" data-unplaced="${esc(e.id)}" aria-pressed="${selected.has(e.id)}" class="${selected.has(e.id)?'spectrum-unplaced-selected':''}">${esc(e.name)} <small>${esc(STATUS_LABELS[p?.status||'unassessed'])}</small></button>`;}).join('')}</div></details>${explanationBlock}</article>`;
  }).join('');
  if(focus)for(const el of list.querySelectorAll('[data-focus]'))if(el.dataset.focus===focus){el.focus({preventScroll:true});break;}
 }
 function fillInspector(){
  if(!data)return;const a=axis()??data.axes[0];axisId=a.id;const e=entry()??entries()[0];entryId=e?.id??null;const p=placement();
  $('spectrum-axis-picker').innerHTML=data.axes.map(a=>`<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('');$('spectrum-axis-picker').value=axisId;
  $('spectrum-entry-picker').innerHTML=entries().map(e=>`<option value="${esc(e.id)}">${esc(e.name)}</option>`).join('');$('spectrum-entry-picker').value=entryId??'';
  form.hidden=!editing;
  for(const key of ['name','left','right','note'])field('axis-'+key).value=a[key];
  field('method').value=data.method;field('status').value=p?.status||'unassessed';
  for(const key of ['low','position','high']){field(key).value=p?.[key]??'';field(key).disabled=p?.status!=='placed';}
  field('placement-note').value=p?.note||'';field('sources').value=(p?.sources||[]).map(s=>`${s.title} | ${s.url}`).join('\n');
  $('spectrum-placement-fields').disabled=!e;
  const index=data.axes.indexOf(a);$('spectrum-up').disabled=index===0;$('spectrum-down').disabled=index===data.axes.length-1;$('spectrum-delete').disabled=data.axes.length===1;
 }
 function render(){$('spectrum-method').textContent=data?.method??'';renderChoices();renderAxes();fillInspector();controls();}
 function toggle(id){if(selected.has(id))selected.delete(id);else selected.add(id);entryId=id;render();}
 function currentPlacement(){let p=placement();if(!p){p={entryId,status:'unassessed',low:null,position:null,high:null,note:'',sources:[]};axis().placements.push(p);}return p;}
 function activate(a,id){axisId=a;if(id)entryId=id;}
 for(const button of panel.querySelectorAll('[data-compare]'))button.addEventListener('click',()=>{const groups={right:['freedom-conservatism','national-conservatism','postliberalism'],roots:['libertarianism','burkean-conservatism','fusionism'],family:['gray-pluralism','blue-labour','postliberalism']};selected=new Set(groups[button.dataset.compare].filter(id=>entries().some(e=>e.id===id)));only=true;scope='all';query='';$('spectrum-only').checked=true;render();});
 $('spectrum-clear').addEventListener('click',()=>{selected.clear();only=false;$('spectrum-only').checked=false;render();});
 $('spectrum-only').addEventListener('change',event=>{only=event.target.checked;render();});
 list.addEventListener('click',event=>{
  if(Date.now()<suppressClickUntil)return;
  const card=event.target.closest('[data-axis]');if(!card)return;const marker=event.target.closest('[data-entry]'),unplaced=event.target.closest('[data-unplaced]'),title=event.target.closest('[data-axis-select]');
  if(marker){activate(card.dataset.axis,marker.dataset.entry);if(!editing)toggle(marker.dataset.entry);else {renderAxes();fillInspector();}}
  else if(unplaced){activate(card.dataset.axis,unplaced.dataset.unplaced);if(!editing)toggle(unplaced.dataset.unplaced);else {renderAxes();fillInspector();}}
  else if(title){activate(card.dataset.axis);renderAxes();fillInspector();if(editing)field('axis-name').focus();}
 });
 function pointerValue(event,rect){return 200*(event.clientX-rect.left)/rect.width-100;}
 list.addEventListener('pointerdown',event=>{
  const el=event.target.closest('[data-part]');if(!editing||busy||!el||event.button!==0)return;
  const card=el.closest('[data-axis]');activate(card.dataset.axis,el.dataset.entry);selected.add(entryId);
  const rect=card.querySelector('.spectrum-plot').getBoundingClientRect();
  drag={id:event.pointerId,part:el.dataset.part,rect,before:clone(data),initial:clone(placement()),start:pointerValue(event,rect),moved:false};
  list.setPointerCapture(event.pointerId);event.preventDefault();renderChoices();fillInspector();
 });
 list.addEventListener('pointermove',event=>{
  if(!drag||event.pointerId!==drag.id)return;const value=pointerValue(event,drag.rect),delta=value-drag.start;if(Math.abs(delta)<1&&!drag.moved)return;drag.moved=true;
  const next=movePlacement(drag.initial,drag.part,drag.initial[drag.part]+delta);Object.assign(placement(),next);renderAxes();
  for(const key of ['low','position','high'])field(key).value=next[key];status('Position changed. Save when ready.');
 });
 function endDrag(event){
  if(!drag||event.pointerId!==drag.id)return;
  const was=drag;drag=null;
  if(event.type==='pointercancel'){data=was.before;render();status('Drag cancelled.');return;}
  if(was.moved){undo.push(was.before);if(undo.length>40)undo.shift();redo=[];changed();render();}
  // Suppress the synthetic click after a drag; the parent keeps pointer capture during redraws.
  if(was.moved)suppressClickUntil=Date.now()+300;
 }
 list.addEventListener('pointerup',endDrag);list.addEventListener('pointercancel',endDrag);
 list.addEventListener('keydown',event=>{
  const el=event.target.closest('[data-part]');if(!editing||busy||!el||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
  event.preventDefault();activate(el.closest('[data-axis]').dataset.axis,el.dataset.entry);remember();
  const p=placement(),value=event.key==='Home'?-100:event.key==='End'?100:p[el.dataset.part]+(event.key==='ArrowLeft'?-1:1)*(event.shiftKey?10:1);
  Object.assign(p,movePlacement(p,el.dataset.part,value));changed();renderAxes();fillInspector();
 });
 for(const [id,key] of [['spectrum-axis-picker','axisId'],['spectrum-entry-picker','entryId']])$(id).addEventListener('change',event=>{if(key==='axisId')axisId=event.target.value;else entryId=event.target.value;renderAxes();fillInspector();});
 form.addEventListener('submit',event=>event.preventDefault());
 form.addEventListener('input',()=>{if(!editing||busy)return;dirty=true;status('Unsaved spectrum changes.');controls();});
 form.addEventListener('change',event=>{
  if(!editing||busy)return;const target=event.target,key=target.name;remember();
  if(key.startsWith('axis-'))axis()[key.slice(5)]=target.value.trim();
  else if(key==='method')data.method=target.value.trim();
  else {
   const p=currentPlacement();
   if(key==='status'){
    p.status=target.value;if(p.status==='placed'){p.low=-15;p.position=0;p.high=15;if(!p.sources.length)p.sources=clone(entry()?.sources||[]);}else {p.low=null;p.position=null;p.high=null;}
   }else if(['low','position','high'].includes(key)){
    const value=target.value===''?NaN:Number(target.value);
    if(!Number.isInteger(value)||Math.abs(value)>100){status('Enter a whole number between −100 and +100.');undo.pop();fillInspector();return;}
    if(key==='position'){p.position=value;p.low=Math.min(p.low,value);p.high=Math.max(p.high,value);}else if(key==='low'&&value<=p.position)p.low=value;else if(key==='high'&&value>=p.position)p.high=value;else {status('Minimum ≤ position ≤ maximum is required.');undo.pop();fillInspector();return;}
   }else if(key==='placement-note')p.note=target.value.trim();
   else if(key==='sources'){
    p.sources=target.value.split('\n').filter(line=>line.trim()).map(line=>{const cut=line.indexOf('|');return cut<1?{title:line.trim(),url:''}:{title:line.slice(0,cut).trim(),url:line.slice(cut+1).trim()};});
   }
  }
  changed();renderAxes();fillInspector();
 });
 $('spectrum-edit-toggle').addEventListener('click',()=>{
  if(!editing){if(!runtime.canStartEdit()){status('Save or reset the Map draft before editing Spectrums.');return;}baseRevision=runtime.getDataset().revision;editing=true;status('Drag a marker to move its mound. Select a marker to reveal its range handles.');}
  else {if(dirty){status('Save or discard your spectrum changes before finishing.');return;}editing=false;status('Viewing saved spectrums.');}
  render();
 });
 $('spectrum-add').addEventListener('click',()=>{
  if(busy||data.axes.length>=40)return;remember();let id='spectrum-'+Date.now().toString(36);while(data.axes.some(a=>a.id===id))id+='a';
  data.axes.push({id,name:'New spectrum',left:'Left endpoint',right:'Right endpoint',note:'',placements:[]});axisId=id;changed();render();field('axis-name').focus();field('axis-name').select();
 });
 for(const [id,delta] of [['spectrum-up',-1],['spectrum-down',1]])$(id).addEventListener('click',()=>{const i=data.axes.findIndex(a=>a.id===axisId),j=i+delta;if(j<0||j>=data.axes.length)return;remember();[data.axes[i],data.axes[j]]=[data.axes[j],data.axes[i]];changed();render();});
 $('spectrum-delete').addEventListener('click',()=>{if(data.axes.length<2)return;remember();data.axes=data.axes.filter(a=>a.id!==axisId);axisId=data.axes[0].id;changed('Spectrum removed from draft. Undo restores it.');render();});
 $('spectrum-undo').addEventListener('click',()=>{if(!undo.length||busy)return;redo.push(clone(data));data=undo.pop();changed();render();});
 $('spectrum-redo').addEventListener('click',()=>{if(!redo.length||busy)return;undo.push(clone(data));data=redo.pop();changed();render();});
 $('spectrum-reset').addEventListener('click',()=>{if(!dirty||busy)return;remember();data=clone(saved);changed('Draft discarded. Undo can restore it until you save.');render();});
 $('spectrum-save').addEventListener('click',async()=>{
  if(!dirty||busy)return;
  try{validateSpectrums(data,entries());}catch(error){status(error.message);return;}
  busy=true;runtime.setBusy(true);controls();status('Saving all spectrums…');
  try{const result=await runtime.save(clone(data),baseRevision);saved=clone(result);data=clone(result);baseRevision=runtime.getDataset().revision;dirty=false;undo=[];redo=[];status('Saved. All spectrum changes are live.');}
  catch(error){status(error.message||'Could not save. Your draft is retained.');}
  finally{busy=false;runtime.setBusy(false);render();}
 });
 $('spectrum-draft-export').addEventListener('click',()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='Political_Atlas_Spectrums_Draft.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status('Draft exported. This does not publish changes.');});
 window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
 let resizeTimer;const resize=()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(!drag&&!panel.hidden)renderAxes();},120);};window.addEventListener('resize',resize);
 return {
  setDataset(next){
   if(!next.spectrums)return;
   if(dirty){status('Site data changed. Your spectrum draft is retained; save will check for conflicts.');return;}
   baseRevision=next.revision??runtime.getDataset().revision;saved=clone(next.spectrums);data=clone(saved);status('Select objects to compare. Hover or focus a marker to inspect its name and range.');selected=new Set([...selected].filter(id=>next.entries.some(e=>e.id===id)));render();
  },
  render(){if(!panel.hidden)render();},isDirty:()=>dirty,isBusy:()=>busy,
  getData:()=>data?clone(data):null,
  state:()=>({editing,dirty,selected:[...selected],axisId,entryId}),
 };
}
