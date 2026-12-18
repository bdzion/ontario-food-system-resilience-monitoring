import { addDays, type Quote, type Triple } from "./prices";
import { meets, weekly } from "./validation";

// Ontario Field Crop Team, 17 July 2025, Table 1 (Johnson et al., 2011).
export const ontarioStudy = "https://fieldcropnews.com/2025/07/optimizing-winter-wheat-quality-at-harvest-2/";
export const harvest = [
  { date:"July 13", day:0, yieldBu:92.4, weight:62.0, sprouts:0 },
  { date:"July 18", day:5, yieldBu:91.8, weight:61.3, sprouts:0 },
  { date:"July 21", day:8, yieldBu:91.7, weight:60.4, sprouts:2.3 },
  { date:"August 1", day:19, yieldBu:88.7, weight:57.8, sprouts:8.8 },
];

// Christian et al. (2025) Table A11, panels C, A and B. Convert proportions
// and standard errors to percentage points. n is round-specific.
export const floodStudy = "https://bfi.uchicago.edu/wp-content/uploads/2025/11/BFI_WP_2025-140.pdf#page=36";
export const floods = {
  Pooled:[[4.2,1.4,6933],[0.5,1.5,7126],[0.2,1,6893]],
  Nepal:[[8.3,2.5,2212],[-0.9,2.7,2365],[1.4,2.5,2408]],
  Bangladesh:[[2.2,1.7,4721],[1.2,1.8,4761],[0,1.1,4485]],
};
const rounds = ["Short run (first survey)","Medium run (second survey)","Long run (final survey)"];
export function effects(group: keyof typeof floods) {
  return floods[group].map(([effect,se,n],i)=>({
    round:rounds[i],effect,se,n,low:effect-1.96*se,high:effect+1.96*se
  }));
}

// The signal is known only after Friday. Compare two SUBSEQUENT quote days.
// One carton per eligible week. No action is identical to waiting.
export function purchase(triples: Triple[], quotes: Quote[], product: string, trigger: number, fee: number) {
  const mid = new Map(quotes.filter(q=>q.series===product).map(q=>[q.date,q.mid]));
  return weekly(triples).filter(w=>w.series===product).flatMap(w=>{
    const start = w.outcome, end = addDays(start,4);
    const early = mid.get(start), late = mid.get(end);
    if (early == null || late == null) return [];
    const flag = meets(w.change,trigger);
    const gap = Math.round(1000*(late-early-fee))/1000;
    return [{decision:w.decision, change:w.change, flag, start, end, early, late, gap, net:flag?gap:0}];
  });
}
