export const STATUS_LABELS={placed:'Placed',unsettled:'No settled position',unassessed:'Not assessed', 'not-applicable':'Not applicable'};
export const clamp=value=>Math.max(-100,Math.min(100,Math.round(value)));
export const percent=value=>(value+100)/2;
export function movePlacement(placement,part,value){
 value=clamp(value);
 if(part==='position'){
  const delta=Math.max(-100-placement.low,Math.min(100-placement.high,value-placement.position));
  return {...placement,low:placement.low+delta,position:placement.position+delta,high:placement.high+delta};
 }
 return {...placement,[part]:part==='low'?Math.min(value,placement.position):Math.max(value,placement.position)};
}
// Pack intervals into separate lanes, leaving enough space for each labeled marker.
export function packPlacements(placements,width=700){
 const lanes=[],padding=6800/Math.max(180,width);
 const items=[...placements].sort((a,b)=>a.low-b.low||a.position-b.position||a.entryId.localeCompare(b.entryId));
 return items.map(p=>{
  const start=Math.min(p.low,p.position-padding),end=Math.max(p.high,p.position+padding);
  let lane=lanes.findIndex(last=>last+3<start);if(lane<0){lane=lanes.length;lanes.push(-Infinity);}lanes[lane]=end;
  return {...p,lane};
 });
}
export function pruneSpectrums(data,entries){const ids=new Set(entries.map(e=>e.id));return {...data,axes:data.axes.map(axis=>({...axis,placements:axis.placements.filter(p=>ids.has(p.entryId))}))};}
export function validateSpectrums(data,entries){
 if(!data?.method?.trim()||data.method.length>3000)throw new Error('Add a methodology, up to 3,000 characters.');
 if(!Array.isArray(data.axes)||!data.axes.length||data.axes.length>40)throw new Error('Use between one and forty spectrums.');
 const ids=new Set(entries.map(e=>e.id)),axes=new Set();
 for(const axis of data.axes){
  if(!/^[a-z][a-z0-9-]{0,79}$/.test(axis.id)||axes.has(axis.id))throw new Error('Use unique, valid spectrum IDs.');axes.add(axis.id);
  for(const key of ['name','left','right'])if(!axis[key]?.trim()||axis[key].trim().length>100)throw new Error('Each spectrum needs a name and two endpoint labels, up to 100 characters each.');
  const seen=new Set();
  for(const p of axis.placements){
   if(!ids.has(p.entryId)||seen.has(p.entryId))throw new Error('Each spectrum can contain an object only once.');seen.add(p.entryId);
   if(!(p.status in STATUS_LABELS))throw new Error('Choose a valid placement status.');
   if(p.status==='placed'){
    if(![p.low,p.position,p.high].every(n=>Number.isInteger(n)&&Math.abs(n)<=100)||p.low>p.position||p.position>p.high)throw new Error('Use minimum ≤ position ≤ maximum between −100 and +100.');
    if(!p.sources?.length)throw new Error('Add at least one source to each assessed placement.');
   }else if([p.low,p.position,p.high].some(n=>n!==null))throw new Error('Unplaced objects cannot have coordinates.');
   for(const source of p.sources||[]){let url;try{url=new URL(source.url);}catch{throw new Error('Check source URLs.');}if(url.protocol!=='https:'||!source.title.trim())throw new Error('Sources need a title and an HTTPS URL.');}
  }
 }
 return data;
}
