import {buildTimelineColumns,RELATION_TYPES,ERA_PRESETS} from './genealogy-model.js';
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sources=items=>`<div class="source-links">${items.map(s=>`<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a>`).join('')}</div>`;
export function initializeGenealogy(runtime){
 let group='split',era='all',focus='',trace=false,organizations=false,relationId='',zoom=1,lastDataset=null,mode='milestones';
 const root=$('genealogy-canvas');
 function dataset(){return runtime.getDataset();}
 function stop(){} // Other widgets call this when switching tabs.
 function ensureYear(year){const range=ERA_PRESETS[era];if(year<range[0]||year>range[1]){era='all';$('gene-era').value=era;}}
 function select(id,milestoneYear){
  const entry=dataset().entries.find(e=>e.id===id);if(!entry)return;
  ensureYear(milestoneYear??entry.startYear);focus=id;relationId='';render();
  root.querySelector(`[data-current="${id}"]`)?.scrollIntoView?.({block:'nearest',inline:'nearest'});
 }
 function selectRelation(id){
  const r=dataset().genealogy.relationships.find(r=>r.id===id);if(!r)return;
  relationId=id;focus=r.to;ensureYear(dataset().entries.find(e=>e.id===focus).startYear);render();
 }
 function inspector(d){
  const entry=d.entries.find(e=>e.id===focus),relation=d.genealogy.relationships.find(r=>r.id===relationId);
  if(relation){
   const from=d.entries.find(e=>e.id===relation.from),to=d.entries.find(e=>e.id===relation.to);
   const relationLabel=relation.basis==='affinity'?'Shared concerns':RELATION_TYPES[relation.type];
   $('gene-detail').innerHTML=`<span class="gene-kicker">${esc(relationLabel)} · ${relation.year}</span><h2>${esc(from.name)} <span class="gene-arrow">→</span> ${esc(to.name)}</h2><p class="body-copy">${esc(relation.summary)}</p><p class="caveat">${esc(relation.caveat)}</p><h3>Evidence for this relationship</h3>${sources(relation.sources)}<div class="gene-detail-actions"><button type="button" data-entry="${esc(from.id)}">Explore ${esc(from.short)}</button><button type="button" data-entry="${esc(to.id)}">Explore ${esc(to.short)}</button></div>`;
  }else if(entry){
   const milestones=d.genealogy.profiles.find(p=>p.entryId===entry.id)?.points||[];
   const milestoneList=milestones.length?`<h3>Turning points</h3><ol class="gene-milestones">${[...milestones].sort((a,b)=>a.year-b.year).map(p=>`<li><strong>${p.year}</strong>${esc(p.note)}${sources(p.sources)}</li>`).join('')}</ol>`:'';
   const incoming=d.genealogy.relationships.filter(r=>r.to===entry.id),outgoing=d.genealogy.relationships.filter(r=>r.from===entry.id);
   const relations=(items,heading)=>items.length?`<h3>${heading}</h3><div class="gene-relations">${items.map(r=>{const other=d.entries.find(e=>e.id===(r.to===entry.id?r.from:r.to));return `<button type="button" data-relation="${esc(r.id)}"><span class="relation-pill ${r.type}">${esc(r.basis==='affinity'?'Shared concerns':RELATION_TYPES[r.type])}</span><strong>${esc(other.name)}</strong><small>${r.year} · ${esc(r.summary)}</small></button>`;}).join('')}</div>`:'';
   $('gene-detail').innerHTML=`<span class="gene-kicker">${esc(entry.kind==='organization'?'Organization':'Tradition / school')} · ${entry.startYear}</span><h2>${esc(entry.name)}</h2><p class="tradition">${esc(entry.tradition)}</p><p class="body-copy">${esc(entry.origin)}</p><p class="caveat">${esc(entry.caveat)}</p><h3>Read more</h3>${sources(entry.sources)}${milestoneList}${relations(incoming,'What it draws on or responds to')}${relations(outgoing,'What it influences or helps organize')}<button type="button" class="gene-open-atlas" data-atlas="${esc(entry.id)}">View on the Map ↗</button>`;
  }else{
   $('gene-detail').innerHTML='<span class="gene-kicker">EXPLORE THE TIMELINE</span><h2>Follow the ideas</h2><p class="body-copy">Read from left to right. Pick a book, debate, or movement milestone to see what changed and how it connects to other ideas.</p><p class="caveat">Dates mark publications, founding and movement milestones.</p>';
  }
  for(const b of $('gene-detail').querySelectorAll('[data-entry]'))b.addEventListener('click',()=>select(b.dataset.entry));
  for(const b of $('gene-detail').querySelectorAll('[data-relation]'))b.addEventListener('click',()=>selectRelation(b.dataset.relation));
  for(const b of $('gene-detail').querySelectorAll('[data-atlas]'))b.addEventListener('click',()=>runtime.openAtlas(b.dataset.atlas));
 }
 function render(){
  const d=dataset();if(!d.genealogy)return;
  if(focus&&!d.entries.some(e=>e.id===focus)){focus='';relationId='';}
  const currentYear=new Date().getFullYear(),preset=ERA_PRESETS[era],start=preset[0],end=preset[1]===2026?currentYear:preset[1];
  const optionsKey=d.entries.map(e=>e.id+':'+e.name).join('|');
  if(lastDataset!==optionsKey){$('gene-focus').innerHTML='<option value="">All entries in this view</option>'+[...d.entries].sort((a,b)=>a.name.localeCompare(b.name)).map(e=>`<option value="${esc(e.id)}">${esc(e.name)}</option>`).join('');lastDataset=optionsKey;}
  $('gene-focus').value=focus;
  const timeline=buildTimelineColumns(d,{start,end,group,focus,trace,organizations,mode});
  root.innerHTML=`<div class="chronology" style="--timeline-column:${220*zoom}px" role="list" aria-label="Left-to-right timeline, ${start} to ${end}">${timeline.columns.map(column=>`<section class="chronology-year" role="listitem" aria-label="${column.year}"><h2>${column.year}</h2><span class="chronology-dot" aria-hidden="true"></span><div class="chronology-events">${column.events.map(event=>{const entry=event.entry;return `<button type="button" class="chronology-event ${entry.id===focus?'active':''}" style="--event-color:${entry.color}" data-current="${esc(entry.id)}" data-milestone="${event.year}" aria-pressed="${entry.id===focus}"><span class="chronology-kind">${entry.kind==='organization'?'Organization':'Tradition / school'}</span><strong>${esc(entry.name)}</strong><span class="chronology-tradition">${esc(entry.tradition)}</span>${mode==='milestones'?`<span class="chronology-milestone-note">${esc(event.note)}</span>`:''}</button>`;}).join('')}</div></section>`).join('')}</div>`;
  for(const button of root.querySelectorAll('[data-current]'))button.addEventListener('click',()=>select(button.dataset.current,Number(button.dataset.milestone)));
  $('gene-current-count').textContent=timeline.entries.length;$('gene-link-count').textContent=timeline.relationships.length;
  $('gene-method').textContent=d.genealogy.method;
  $('gene-scope').textContent=d.genealogy.scope;
  $('gene-empty').hidden=Boolean(timeline.entries.length);
  inspector(d);
 }
 $('gene-mode').addEventListener('change',e=>{mode=e.target.value;render();});
 $('gene-group').addEventListener('change',e=>{group=e.target.value;focus='';relationId='';trace=false;$('gene-trace').checked=false;render();$('gene-scroll').scrollLeft=0;});
 $('gene-era').addEventListener('change',e=>{era=e.target.value;relationId='';render();$('gene-scroll').scrollLeft=0;});
 $('gene-focus').addEventListener('change',e=>{if(e.target.value)select(e.target.value);else{focus='';relationId='';render();}});
 $('gene-trace').addEventListener('change',e=>{trace=e.target.checked;render();});
 for(const [id,delta] of [['gene-zoom-in',.25],['gene-zoom-out',-.25]])$(id).addEventListener('click',()=>{zoom=Math.max(1,Math.min(2,zoom+delta));$('gene-zoom-value').textContent=zoom+'×';render();});
 $('gene-reset').addEventListener('click',()=>{focus='';relationId='';trace=false;zoom=1;group='split';era='all';organizations=false;mode='milestones';$('gene-mode').value=mode;$('gene-group').value=group;$('gene-era').value=era;$('gene-trace').checked=false;$('gene-zoom-value').textContent='1×';render();$('gene-scroll').scrollLeft=0;});
 render();return {render,stop,select,getState:()=>({group,era,focus,trace,relationId,zoom,mode})};
}
