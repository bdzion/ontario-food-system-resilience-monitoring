import type { Point } from "../data/live";
import { addDays, type Triple } from "./prices";

export const signals = {
  groceries: { id:"cpi_food_stores_on", name:"Ontario groceries", lag:1, cuts:[2,3,4,5], initial:3 },
  vegetables: { id:"cpi_fresh_veg_on", name:"Ontario fresh vegetables", lag:1, cuts:[5,10,15,20], initial:10 },
  farm: { id:"farm_total_on", name:"Ontario farm prices", lag:3, cuts:[5,10,15,20], initial:10 },
  diesel: { id:"diesel_tor", name:"Toronto diesel", lag:1, cuts:[10,15,20,25], initial:20 },
  quotes: { id:"quotes", name:"Toronto wholesale produce", lag:0, cuts:[5,10,15,20], initial:10 }
};

export type Signal = keyof typeof signals;
export interface Pair {
  series: string;
  decision: string;
  input: string;
  available: string | null;
  change: number;
  outcome: string;
  result: number;
  baseline: boolean;
  event: boolean;
}

export function monthShift(day: string, n: number): string {
  const d = new Date(day);
  return new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+n,1)).toISOString().slice(0,10);
}

function annual(m: Map<string,Point>, t: string) {
  const p = m.get(t), base = m.get(monthShift(t,-12));
  if (p?.v == null || !base?.v || !Number.isFinite(p.v) || !Number.isFinite(base.v) || base.v <= 0) return null;
  const dates = [p.released,base.released];
  return { value:100*(p.v-base.v)/base.v, available:dates.every(Boolean) ? dates.sort().at(-1)! : null };
}

// Float tolerance applies only to the binary representation of exact ties.
export function meets(value: number, cutoff: number): boolean {
  return value >= cutoff - 1e-9;
}

export function monthly(series: string, input: Point[], grocery: Point[], lag: number, horizon: number, asOf: string) {
  const a = new Map(input.map(p=>[p.t,p]));
  const b = new Map(grocery.map(p=>[p.t,p]));
  const rows: Pair[] = [];
  const omitted = { missing:0, unpublished:0, pending:0 };
  if (!grocery.length || !input.length) return { rows, omitted };
  const start = [monthShift(input[0].t,12+lag),monthShift(grocery[0].t,13)].sort()[1];
  for(let m=start; m<=asOf; m=monthShift(m,1)) {
    const decision = addDays(monthShift(m,1),-1);
    if(decision>asOf) break;
    const after = monthShift(m,horizon);
    if(after>grocery[grocery.length-1].t) { omitted.pending++; continue; }
    const t = monthShift(m,-lag);
    const signal = annual(a,t), now = annual(b,monthShift(m,-1)), future = annual(b,after);
    if(!signal || !now || !future) { omitted.missing++; continue; }
    if(!signal.available || !now.available || !future.available ||
       signal.available>decision || now.available>decision ||
       future.available<=decision || future.available>asOf) {
      omitted.unpublished++; continue;
    }
    rows.push({ series, decision, input:t, available:signal.available, change:signal.value,
      outcome:after, result:future.value, baseline:meets(now.value,5), event:meets(future.value,5) });
  }
  return { rows, omitted };
}

export function weekly(triples: Triple[]): Pair[] {
  return triples.map(t=>({
    series:t.series, decision:addDays(t.centre,4), input:t.centre, available:null,
    change:100*(t.centreSum-t.prev)/t.prev, outcome:addDays(t.centre,7),
    result:100*(t.next-t.centreSum)/t.centreSum, baseline:t.centreSum*100>=110*t.prev,
    event:t.next*100>=110*t.centreSum
  })).sort((a,b)=>a.decision.localeCompare(b.decision));
}

export function outcome(r: Pair, cut: number) {
  return meets(r.change,cut) ? (r.event ? "Hit" : "False alarm") : r.event ? "Miss" : "Quiet";
}

export function assess(rows: Pair[], cut: number | null) {
  const events = rows.filter(r=>r.event).length;
  const flags = rows.filter(r=>cut===null ? r.baseline : meets(r.change,cut));
  const tp = flags.filter(r=>r.event).length;
  const n = rows.length, fp = flags.length-tp;
  return { n, flags:flags.length, tp, fp, fn:events-tp, tn:n-events-fp, events,
    precision:flags.length ? 100*tp/flags.length : null, recall:events ? 100*tp/events : null,
    falseRate:n>events ? 100*fp/(n-events) : null, rate:n ? 100*events/n : null };
}
