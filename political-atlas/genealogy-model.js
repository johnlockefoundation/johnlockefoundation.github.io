export const RELATION_TYPES={inherits:'Inherits',modifies:'Modifies',synthesizes:'Synthesizes',rejects:'Rejects',organizes:'Organizes'};
export const ERA_PRESETS={modern:[1950,2026],roots:[1500,1950],recent:[1990,2026],all:[1500,2026]};
export const STORY_GROUPS={
 formation:['lockean-liberalism','burkean-conservatism','european-conservatism','libertarianism','fusionism','paleoconservatism'],
 split:['fusionism','paleoconservatism','right-wing-populism','national-conservatism','freedom-conservatism','postliberalism','catholic-integralism','common-good-constitutionalism'],
 postliberal:['gray-pluralism','blue-labour','postliberalism','catholic-integralism','protestant-christian-nationalism','national-conservatism'],
 liberal:['civic-republicanism','lockean-liberalism','social-liberalism','rawlsian-liberalism','communitarianism','democratic-socialism'],
};
export function pruneGenealogy(genealogy,entries){
 const ids=new Set(entries.map(e=>e.id));
 return {...genealogy,relationships:(genealogy.relationships||[]).filter(r=>ids.has(r.from)&&ids.has(r.to)),profiles:(genealogy.profiles||[]).filter(p=>ids.has(p.entryId))};
}
export function profileValue(profile,year){
 if(!profile?.points.length)return null;
 const points=[...profile.points].sort((a,b)=>a.year-b.year);
 if(year<points[0].year)return null;
 const left=points.filter(p=>p.year<=year).at(-1),right=points.find(p=>p.year>year);
 if(!right)return left.value;
 const t=(year-left.year)/(right.year-left.year),smooth=t*t*(3-2*t);
 return left.value+(right.value-left.value)*smooth;
}
export function profileNote(profile,year){return [...(profile?.points||[])].sort((a,b)=>a.year-b.year).filter(p=>p.year<=year).at(-1)||null;}
export function visibleEntries(dataset,group,focus,trace,organizations){
 const ids=new Set(group==='all'?dataset.entries.map(e=>e.id):STORY_GROUPS[group]||STORY_GROUPS.split);
 if(focus)ids.add(focus);
 if(trace&&focus){for(const r of dataset.genealogy.relationships)if(r.from===focus||r.to===focus){ids.add(r.from);ids.add(r.to);}}
 return dataset.entries.filter(e=>ids.has(e.id)&&(organizations||e.kind!=='organization'||e.id===focus));
}
// Dates set the order; equal column spacing keeps nearby milestones readable.
export function buildTimelineColumns(dataset,{start,end,group='split',focus='',trace=false,organizations=false,mode='origins'}){
 const candidates=visibleEntries(dataset,group,focus,trace,organizations)
  .filter(e=>mode==='milestones'||e.startYear>=start&&e.startYear<=end)
  .sort((a,b)=>a.startYear-b.startYear||a.name.localeCompare(b.name));
 const events=candidates.flatMap(entry=>{
  const profile=dataset.genealogy.profiles.find(p=>p.entryId===entry.id);
  const points=mode==='milestones'&&profile?.points.length?profile.points:[{year:entry.startYear,note:entry.origin,sources:entry.sources}];
  return points.filter(p=>p.year>=start&&p.year<=end).map(p=>({entry,year:p.year,note:p.note,sources:p.sources}));
 }).sort((a,b)=>a.year-b.year||a.entry.name.localeCompare(b.entry.name));
 const entries=candidates.filter(e=>events.some(v=>v.entry.id===e.id)),columns=[];
 for(const event of events){
  let column=columns.at(-1);
  if(!column||column.year!==event.year){column={year:event.year,entries:[],events:[]};columns.push(column);}
  column.entries.push(event.entry);column.events.push(event);
 }
 const ids=new Set(entries.map(e=>e.id));
 const relationships=dataset.genealogy.relationships.filter(r=>ids.has(r.from)&&ids.has(r.to));
 return {columns,entries,relationships};
}
