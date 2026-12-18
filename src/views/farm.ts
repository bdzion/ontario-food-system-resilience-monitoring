import type { Release } from "../data/live";
import { forward, revised } from "../lib/observations";
import { assess, meets } from "../lib/validation";
import { fmtDate, fmtPct } from "../lib/format";
import { toCsv } from "../lib/csv";
import { download, esc } from "../ui/dom";

export function farmReview(r: Release|null, lead:number, cut:number) {
  const prices = r?.series.farm_total_on?.points ?? [];
  const food = r?.series.cpi_food_stores_on?.points ?? [];
  const pairs = revised(prices,food,lead,cut);
  const track = forward(r?.observations ?? [],lead);
  const dates = new Set(prices.map(p=>p.released).filter(Boolean));
  const latest = track.at(-1);
  const complete = track.flatMap(m=>m.value===null?[]:[{series:"farm_total_on",input:m.month,decision:m.month,
    available:m.seen, change:m.signal, outcome:m.target, result:m.value, baseline:false, event:meets(m.value,5)}]);
  const stats = assess(complete,cut);
  const group = (high:boolean) => {
    const results = pairs.filter(x=>x.above===high);
    const n = results.filter(x=>x.elevated).length;
    const share = results.length ? 100*n/results.length : null;
    return `<tr><th scope="row">${high?"At least":"Below"} ${cut}%</th><td>${results.length}</td><td>${n}</td><td>${share==null?"—":fmtPct(share)}</td></tr>`;
  };
  const html = pairs.length?`<section class="result-panel">
    <p class="folio">Revised history · Descriptive comparison</p>
    <h2>What pattern appears in the revised series?</h2>
    <p>The farm index has ${prices.length} monthly entries but only ${dates.size} distinct release dates. Several years can be republished together. These figures cannot tell us what buyers knew in each earlier month.</p>
    <p>For ${pairs.length} paired months, compare farm prices three months before the reference month with grocery inflation ${lead} months after it. All changes are year over year. This table uses the full revised series, separate from the warning score.</p>
    <div class="table-wrap" tabindex="0"><table id="revised"><caption>Reference months ${pairs[0].month.slice(0,7)} to ${pairs[pairs.length-1].month.slice(0,7)}</caption>
      <thead><tr><th>Farm prices</th><th>Months</th><th>Later grocery inflation ≥ 5%</th><th>Share</th></tr></thead>
      <tbody>${group(true)}${group(false)}</tbody></table></div>
    <p>These groups can differ for many reasons, including common costs and seasonality. The comparison cannot establish an early warning or a causal effect.</p>
    <button class="btn" id="revised-download">Revised series pairs · CSV</button>
  </section>
  <section class="study">
    <p class="folio">Prospective check · Archived observations</p>
    <h2>How will we test future warnings?</h2>
    <p>Each month, the Lab keeps the latest successfully retrieved farm price pair from three months earlier. After month end the record closes. A grocery outcome is drawn from the following month’s archive after the target period. Missing pairs stay unscored.</p>
    ${latest ? `<p>For ${latest.month}, the farm price change was ${fmtPct(latest.signal,1,true)} as observed on ${esc(fmtDate(latest.seen.slice(0,10)))} UTC. The target grocery month is ${latest.target}.</p>
      <p><strong>${stats.n} of ${track.length} records have an outcome.</strong> ${stats.n?`Hits ${stats.tp} · False alarms ${stats.fp} · Misses ${stats.fn} · Quiet ${stats.tn}.`:"Performance is pending."}</p>
      <button class="btn" id="observations-download">Dated observations · CSV</button>`:"<p>Waiting for the first eligible monthly release.</p>"}
    <p class="meta">The current UTC month can change. This uses the chosen threshold and lead across all archived months. Thresholds are exploratory.</p>
  </section>`:"";
  return {html,mount(root:HTMLElement){
    root.querySelector("#revised-download")?.addEventListener("click",()=>download("farm-revised-comparison.csv",
      toCsv(["release","basis","farm_period","farm_yoy_pct","reference_month","cut_pct","outcome_month","grocery_yoy_pct","target_pct"],pairs.map(x=>[r?.release_id,"revised history only",x.input,x.signal,x.month,cut,x.outcome,x.result,5]))));
    root.querySelector("#observations-download")?.addEventListener("click",()=>download("farm-observed-comparison.csv",
      toCsv(["release","month","retrieved_utc","farm_yoy_pct","threshold_pct","target_month","outcome_retrieved_utc","grocery_yoy_pct","target_pct"],track.map(x=>[r?.release_id,x.month,x.seen,x.signal,cut,x.target,x.observed,x.value,5]))));
  }};
}
