import type { HayCounty, River } from "../data/live";

export function foragePairs(river: River, county: HayCounty) {
  if(river.area!==county.county) return [];
  const hay = new Map((county.history??[]).map(h=>[h.year,h.yield]));
  return (river.july??[]).flatMap(j=>{
    const y = hay.get(j.year);
    const prior:number[]=[];
    for(let i=1;i<=5;i++){
      const v = hay.get(j.year-i);
      if(v!=null && Number.isFinite(v) && v>0) prior.push(v);
    }
    if(j.years<10 || !Number.isFinite(j.percentile) || y==null || !Number.isFinite(y) || y<0 || prior.length<3) return [];
    const mean = prior.reduce((a,b)=>a+b,0)/prior.length;
    return [{...j, yield:y, base:mean, yearsHay:prior.length, share:100*y/mean, event:y*100<80*mean-1e-9}];
  });
}

export function forageScore(pairs: ReturnType<typeof foragePairs>, threshold:number) {
  const warnings = pairs.filter(x=>x.percentile<threshold);
  const events = pairs.filter(x=>x.event);
  const hits = warnings.filter(x=>x.event).length;
  return {hits, flags:warnings.length, falseAlarms:warnings.length-hits,
    missed:events.length-hits, events:events.length, quiet:pairs.length-events.length-warnings.length+hits};
}
