import { forward, revised } from "../../src/lib/observations";
import { foragePairs, forageScore } from "../../src/lib/forage";
import type { River, HayCounty } from "../../src/data/live";
import { expect, it } from "vitest";
import { market } from "../../src/data";
import { assess, monthly, weekly, monthShift } from "../../src/lib/validation";
import { screen } from "../../src/lib/prices";
import { effects, purchase } from "../../src/lib/action";

it("reproduces each frozen screen and leaves undefined rates blank",()=>{
  const m = market();
  for(const t of [5,10,15,20]){
    const {n,flags,tp,fp,fn,tn,precision,recall,events} = screen(m.triples,t);
    expect(assess(weekly(m.triples),t)).toMatchObject({n,flags,tp,fp,fn,tn,precision,recall,events});
  }
  expect(assess([],5)).toMatchObject({precision:null,recall:null,falseRate:null,rate:null});
});

it("uses calendar months, handles exact ties and rejects late revisions on either side of a ratio",()=>{
  const data = Array.from({length:18},(_,i)=>({t:monthShift("2022-01-01",i),v:i<12?100:i===12?103:105,released:monthShift("2022-01-01",i+1)}));
  const trial = () => monthly("sample",data,data,1,3,"2023-07-01");
  expect(trial().rows[0]).toMatchObject({decision:"2023-02-28",outcome:"2023-05-01",event:true,baseline:false});
  expect(assess(trial().rows,3).tp).toEqual(2);
  data[0].released = "2023-03-01";
  expect(trial().rows).toHaveLength(1);
  data[13].released = "";
  expect(trial().rows).toHaveLength(0);
  expect(trial().omitted.unpublished).toBe(2);
  expect(monthly("sample",data,data.slice(1),1,6,"2023-04-30").rows).toHaveLength(0);
});

it("never fills a missing month by shifting another observation",()=>{
  const data = Array.from({length:19},(_,i)=>({t:monthShift("2020-01-01",i),v:i===12?null:150,released:monthShift("2020-01-01",i+1)}));
  const result=monthly("sample",data,data,1,3,"2021-08-01");
  expect(result.omitted.missing).toBe(1);
  expect(result.rows[0].decision).toBe("2021-03-31");
});

it("charges holding costs on triggered purchases only and uses strictly later prices",()=>{
  const m=market();
  const a=purchase(m.triples,m.quotes,"tomatoes-otv-on",10,0);
  const b=purchase(m.triples,m.quotes,"tomatoes-otv-on",10,1);
  expect(a.some(x=>x.flag)).toBe(true);
  expect(a.every(x=>x.start>x.decision && x.end>x.start)).toBe(true);
  a.forEach((row,i)=>expect(b[i].net).toBeCloseTo(row.flag?row.late-row.early-1:0));
  expect(effects("Pooled")[0].low).toBeCloseTo(1.456);
  expect(effects("Bangladesh")[0].low).toBeLessThan(0);
});

it("uses only earlier local hay records and excludes exact boundary ties",()=>{
  const river={area:"A",july:[{year:2020,percentile:25,years:10,flow:3}]} as River;
  const county={county:"A",history:[2016,2017,2018,2020,2022].map(year=>({year,yield:year===2020?8:year===2022?500:10}))} as HayCounty;
  const pairs = foragePairs(river,county);
  expect(pairs[0]).toMatchObject({base:10,share:80,event:false});
  expect(forageScore(pairs,25).quiet).toBe(1);
  expect(forageScore(pairs,40).falseAlarms).toBe(1);
  expect(foragePairs(river,{...county, county:"B"})).toEqual([]);
  expect(foragePairs(river,{...county, history:county.history!.slice(1)})).toEqual([]);
});

it("matches a prospective outcome by the exact target month and keeps the revised comparison separate",()=>{
  const pair={seen:"2026-12-18T04:00:00Z",current:{t:"2026-09-01",v:110},prior:{t:"2025-09-01",v:100}};
  const later={seen:"2027-04-22T00:00:00Z",current:{t:"2027-03-01",v:105},prior:{t:"2026-03-01",v:100}};
  const track=[{month:"2026-12",farm_total_on:pair},{month:"2027-04",cpi_food_stores_on:later}];
  expect(forward(track,3)[0]).toMatchObject({signal:10,target:"2027-03",value:5});
  expect(forward(track,6)[0].value).toBeNull();
  expect(revised([pair.prior,pair.current],[later.prior,later.current],3,10)[0]).toMatchObject({above:true,elevated:true});
});
