import { release } from "../data/live";
import { foragePairs, forageScore } from "../lib/forage";
import { toCsv } from "../lib/csv";
import { fmtNum, fmtPct } from "../lib/format";
import { esc, download } from "../ui/dom";
import { stamp } from "../ui/trend";
import { bindPicks, figure, picker, researchNav } from "../ui/research";
import type { Route } from "../ui/router";
import type { View } from "./types";
import { pageHead } from "../ui/layout";

const areas = ["Peterborough","Thunder Bay"];
const cuts = [10,25,40];
const fraction = (n:number,d:number)=>d?fmtPct(100*n/d,1):"—";

export function forageView(route: Route): View {
  const r = release(), p = route.params;
  const area = areas.find(a=>p.get("area")===a)??areas[0];
  const cut = cuts.find(t=>p.get("flow")===String(t))??25;
  const station = r?.rivers?.stations.find(s=>s.area===area);
  const county = r?.hay?.counties.find(c=>c.county===area);
  const rows = station && county ? foragePairs(station,county) : [];
  const x = forageScore(rows,cut);
  const title = "Could July river flow flag a poor hay year?";
  const classify = (flag:boolean,event:boolean)=>flag?(event?"Hit":"False alarm"):(event?"Miss":"Quiet");
  const body = !rows.length ? `<p class="notice">No matched years for this selection in the current release. Missing records cannot establish that conditions were normal.</p>` :
    `<div class="result-panel">
      <p class="folio">${esc(station!.name)} · ${station!.station} · ${rows[0].year}–${rows.at(-1)!.year}</p>
      <h2>${x.flags?`${x.hits} of ${x.flags} low-flow warning${x.flags===1?"":"s"} came in a poor hay year.`:"Flow was never low enough to warn."}</h2>
      <p>${x.falseAlarms} false alarm${x.falseAlarms===1?"":"s"}, ${x.missed} poor hay year${x.missed===1?"":"s"} missed and ${x.quiet} quiet year${x.quiet===1?"":"s"}.</p>
      <dl class="metrics">${figure("Warnings that came true",fraction(x.hits,x.flags),"precision · "+x.hits+" of "+x.flags+" warnings")}${figure("Poor years caught",fraction(x.hits,x.events),"sensitivity · "+x.hits+" of "+x.events+" poor years")}${figure("How often a poor year happens anyway",fraction(x.events,rows.length),x.events+" of "+rows.length+" years")}</dl>
      <p class="meta">A dash means there was nothing to divide by. ${(station!.july??[]).length-rows.length} years of flow had no usable hay figure to compare with.</p>
      ${x.events ? `<p class="small-sample"><strong>Read with care.</strong> There ${x.events===1?"was":"were"} only ${x.events} poor hay year${x.events===1?"":"s"} in ${rows.length} years. One year more or less would move the share of poor years caught by about ${fmtNum(100/x.events,0)} percentage points.</p>` : ""}
    </div>
    <h2>Compare warning thresholds</h2>
    <div class="table-wrap" tabindex="0"><table><thead><tr><th>Below percentile</th><th>Warnings</th><th>Hits</th><th>False alarms</th><th>Misses</th><th>Quiet</th></tr></thead>
      <tbody>${cuts.map(t=>{const z=forageScore(rows,t);return `<tr class="${t===cut?"chosen":""}"><th scope="row">${t}${t===cut?" · selected":""}</th><td>${z.flags}</td><td>${z.hits}</td><td>${z.falseAlarms}</td><td>${z.missed}</td><td>${z.quiet}</td></tr>`;}).join("")}</tbody></table></div>
    <h2>Year by year</h2>
    <div class="table-wrap" tabindex="0"><table class="years"><caption>Flow and hay yield · ${area}</caption>
      <thead><tr><th>Year</th><th>Flow (m³/s)</th><th>Percentile</th><th>Yield as share of prior average</th><th>Reading</th></tr></thead>
      <tbody>${[...rows].reverse().map(z=>`<tr><th scope="row">${z.year}</th><td>${fmtNum(z.flow,3)}</td><td>${fmtNum(z.percentile,1)}</td><td><div class="yield-band" aria-hidden="true"><i style="width:${Math.min(100,z.share/2)}%"></i></div> ${fmtPct(z.share,1)}</td><td>${classify(z.percentile<cut,z.event)}</td></tr>`).join("")}</tbody></table></div>
    <p class="meta">The marker shows 80% of the local average. Bars stop at 200%. The numbers show the full values.</p>
    <button id="years-download" class="btn">Download paired years · CSV</button>`;
  const html = `${researchNav("validation")}
    ${pageHead({ eyebrow: "Evidence 1 of 2 · River flow and hay", title,
      lede: "A dry summer shows up in rivers before it shows up in the county hay estimates, which OMAFA publishes months later. If low river flow at the end of July tended to come in poor hay years, it could prompt an earlier conversation with livestock farmers about winter feed.",
      aside: `<h2 class="small-h">The test</h2><p>Flag a year if the average flow for the week ending July 31 was among the lowest for that time of year. Then check whether that county's hay yield was below 80% of its recent average.</p><div class="text-links"><a href="#/?layer=hay&amp;p=${encodeURIComponent(area)}">See the harvest map →</a><a href="#/regions?p=${encodeURIComponent(area)}">Open regional profile →</a></div>` })}
    <a href="#/validation">Back to the price warnings →</a>
    <div class="controls">${picker("area","County or district",area,areas.map(a=>[a,a]))}${picker("flow","July flow below",cut,cuts.map(t=>[t,t+"th percentile"]))}</div>
    <p class="rule">Flag a year if the seven-day mean flow on July 31 was below the ${cut}th percentile. Compare it with annual hay yield below 80% of its prior average.</p>
    ${station?.retained?`<p class="notice">The latest station request failed. This test uses the previous approved record.</p>`:""}
    ${body}
    <div class="wide-two meaning"><div><h2>What this comparison means</h2>
    <p>One river gauge measures one watershed. It cannot describe soil moisture across a whole county or district. Some hay, often the first cut, is already harvested by the end of July, so low flow speaks mainly to later cuts and pasture. This shows whether low flow and poor hay years tended to come together. It does not show that a July warning would have given farmers time to act, or that acting would have helped.</p></div>
    <div class="meaning-side"><details class="reproduce"><summary>Reproduce the comparison</summary>
      <p>Require discharge on every day from July 25 to 31. Rank that mean against earlier years in the downloaded record, using July 24 to August 7 with at least seven days per reference year. Require at least ten earlier years. Ties count half. Exclude the year under test and every later year.</p>
      <p>For each annual yield use only the previous five calendar years, requiring at least three positive observations. Missing years stay missing. Classify before rounding. The Lab uses the 10th and 25th percentiles for unusually low flow. The 40th is a sensitivity check. The 80% yield threshold is a screening convention.</p>
      <p>Historical series can be revised. The available flow record changes as the download window moves. Approved flows differ from the provisional daily readings that an operator would have seen. Do not treat this as an official drought rule.</p>
    </details>
    <p class="meta">${stamp("ON-12")} · ${stamp("ON-16")} · ${esc(r?.release_id??"Release unavailable")}</p>
    <a href="#/case/forage" class="btn primary">Test a feed delivery decision →</a></div></div>`;
  return {title,nav:"evidence",html,crumbs:[[title]],mount(root){
    bindPicks(root,"forage");
    root.querySelector("#years-download")?.addEventListener("click",()=>download("flow-hay-"+area+".csv",
      toCsv(["release","station","area","year","july31_m3_s","prior_flow_years","percentile","below_pctile","yield_tons_ac","prior_yield_years","prior_mean","share_pct","below_yield_pct","result"],
        rows.map(z=>[r?.release_id,station?.station,area,z.year,z.flow,z.years,z.percentile,cut,z.yield,z.yearsHay,z.base,z.share,80,classify(z.percentile<cut,z.event)]))));
  }};
}
