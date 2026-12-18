import type { ObservationMonth, ObservedPair, Point } from "../data/live";
import { meets, monthShift } from "./validation";

export function change(pair?: ObservedPair) {
  if (!pair || pair.current.v == null || !pair.prior.v) return null;
  return 100 * (pair.current.v - pair.prior.v) / pair.prior.v;
}

export function forward(months: ObservationMonth[], lead: number) {
  const archive = new Map(months.map(x => [x.month,x]));
  return months.flatMap(m=>{
    const signal = change(m.farm_total_on);
    if (signal == null || !m.farm_total_on) return [];
    const target = monthShift(m.month+"-01",lead).slice(0,7);
    const result = archive.get(monthShift(m.month+"-01",lead+1).slice(0,7))?.cpi_food_stores_on;
    return [{month:m.month,seen:m.farm_total_on.seen,signal,target,value:change(result),observed:result?.seen}];
  });
}

// Descriptive sensitivity check only. It deliberately uses revised values
// and never contributes a single pair to the published-date warning test.
export function revised(farm: Point[], groceries: Point[], lead: number, cut: number) {
  const yearly = (points:Point[]) => {
    const index=new Map(points.map(p=>[p.t,p.v]));
    return (t:string) => {
      const now=index.get(t), old=index.get(monthShift(t,-12));
      return now == null || !old ? null : 100*(now-old)/old;
    };
  };
  const a=yearly(farm), b=yearly(groceries);
  return farm.flatMap(p=>{
    const month = monthShift(p.t,3);
    const outcome = monthShift(month,lead);
    const signal = a(p.t), result = b(outcome);
    if(signal == null || result == null) return [];
    return [{month, input:p.t, signal, outcome, result, above:meets(signal,cut), elevated:meets(result,5)}];
  });
}
