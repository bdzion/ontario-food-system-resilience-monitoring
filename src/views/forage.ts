import { release } from "../data/live";
import { foragePairs, forageScore } from "../lib/forage";
import { toCsv } from "../lib/csv";
import { fmtNum, fmtPct } from "../lib/format";
import { esc, download } from "../ui/dom";
import { stamp } from "../ui/trend";
import { bindPicks, figure, picker, researchNav } from "../ui/research";
import type { Route } from "../ui/router";
import type { View } from "./types";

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
      <h2>${x.flags?`${x.hits} of ${x.flags} warning${x.flags===1?"":"s"} coincided with a poor hay year.`:"The rule gave no warnings."}</h2>
      <p>${x.falseAlarms} false alarm${x.falseAlarms===1?"":"s"}, ${x.missed} missed poor harvest${x.missed===1?"":"s"} and ${x.quiet} quiet year${x.quiet===1?"":"s"}.</p>
      <dl class="metrics">${figure("Precision",fraction(x.hits,x.flags),x.hits+" hits / "+x.flags+" warnings")}${figure("Sensitivity",fraction(x.hits,x.events),x.hits+" hits / "+x.events+" poor years")}${figure("Event frequency",fraction(x.events,rows.length),x.events+" poor years / "+rows.length+" paired years")}</dl>
      <p class="meta">A dash means the denominator is zero. ${(station!.july??[]).length-rows.length} flow records lacked a usable yield or baseline.</p>
    </div>
    <h2>Compare warning thresholds</h2>
    <div class="table-wrap" tabindex="0"><table><thead><tr><th>Below percentile</th><th>Warnings</th><th>Hits</th><th>False alarms</th><th>Misses</th><th>Quiet</th></tr></thead>
      <tbody>${cuts.map(t=>{const z=forageScore(rows,t);return `<tr class="${t===cut?"chosen":""}"><th scope="row">${t}${t===cut?" · selected":""}</th><td>${z.flags}</td><td>${z.hits}</td><td>${z.falseAlarms}</td><td>${z.missed}</td><td>${z.quiet}</td></tr>`;}).join("")}</tbody></table></div>
    <h2>Which years did it miss?</h2>
    <div class="table-wrap" tabindex="0"><table class="years"><caption>Flow and hay yield · ${area}</caption>
      <thead><tr><th>Year</th><th>Flow (m³/s)</th><th>Percentile</th><th>Yield as share of prior average</th><th>Reading</th></tr></thead>
      <tbody>${[...rows].reverse().map(z=>`<tr><th scope="row">${z.year}</th><td>${fmtNum(z.flow,3)}</td><td>${fmtNum(z.percentile,1)}</td><td><div class="yield-band" aria-hidden="true"><i style="width:${Math.min(100,z.share/2)}%"></i></div> ${fmtPct(z.share,1)}</td><td>${classify(z.percentile<cut,z.event)}</td></tr>`).join("")}</tbody></table></div>
    <p class="meta">The marker shows 80% of the local average. Bars stop at 200%. The numbers show the full values.</p>
    <button id="years-download" class="btn">Download paired years · CSV</button>`;
  const html = `${researchNav("validation")}
    <p class="eyebrow">Historical validation · Forage</p><h1 id="page-title" tabindex="-1">${title}</h1>
    <p class="lede">The indicator page flags low flow and below-usual hay yields. Check whether those signals occurred in the same years.</p>
    <a href="#/validation">Compare price warnings instead →</a>
    <div class="controls">${picker("area","County or district",area,areas.map(a=>[a,a]))}${picker("flow","July flow below",cut,cuts.map(t=>[t,t+"th percentile"]))}</div>
    <p class="rule">Flag a year if the seven-day mean flow on July 31 was below the ${cut}th percentile. Compare it with annual hay yield below 80% of its prior average.</p>
    ${station?.retained?`<p class="notice">The latest station request failed. This test uses the previous approved record.</p>`:""}
    ${body}
    <h2>What this comparison means</h2>
    <p>A gauge drains one watershed. It cannot describe soil moisture across a county or district. Some hay may already have been cut by July. This is an association using approved historical data, with no demonstrated operational lead time.</p>
    <details><summary>Reproduce the comparison</summary>
      <p>Require discharge on every day from July 25 to 31. Rank that mean against earlier years in the downloaded record, using July 24 to August 7 with at least seven days per reference year. Require at least ten earlier years. Ties count half. Exclude the year under test and every later year.</p>
      <p>For each annual yield use only the previous five calendar years, requiring at least three positive observations. Missing years stay missing. Classify before rounding. The Lab uses the 10th and 25th percentiles for unusually low flow. The 40th is a sensitivity check. The 80% yield threshold is a screening convention.</p>
      <p>Historical series can be revised. The available flow record changes as the download window moves. Approved flows differ from the provisional daily readings that an operator would have seen. Do not treat this as an official drought rule.</p>
    </details>
    <p class="meta">${stamp("ON-12")} · ${stamp("ON-16")} · ${esc(r?.release_id??"Release unavailable")}</p>
    <a href="#/case/forage" class="btn primary">Test a feed delivery decision →</a>`;
  return {title,nav:"evidence",html,crumbs:[[title]],mount(root){
    bindPicks(root,"forage");
    root.querySelector("#years-download")?.addEventListener("click",()=>download("flow-hay-"+area+".csv",
      toCsv(["release","station","area","year","july31_m3_s","prior_flow_years","percentile","below_pctile","yield_tons_ac","prior_yield_years","prior_mean","share_pct","below_yield_pct","result"],
        rows.map(z=>[r?.release_id,station?.station,area,z.year,z.flow,z.years,z.percentile,cut,z.yield,z.yearsHay,z.base,z.share,80,classify(z.percentile<cut,z.event)]))));
  }};
}
