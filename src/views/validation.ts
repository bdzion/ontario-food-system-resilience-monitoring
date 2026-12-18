import { farmReview } from "./farm";
import { market, quoteMeta } from "../data";
import { release, series } from "../data/live";
import { assess, monthly, outcome, signals, weekly, type Signal, type Pair } from "../lib/validation";
import { fmtDate, fmtPct } from "../lib/format";
import { toCsv } from "../lib/csv";
import { esc, download, cite } from "../ui/dom";
import { stamp } from "../ui/trend";
import { bindPicks, figure, picker, researchNav } from "../ui/research";
import type { Route } from "../ui/router";
import type { View } from "./types";

function rate(n: number | null) { return n == null ? "—" : fmtPct(n,1); }

function scoreRow(label: string, rows: Pair[], t: number|null, chosen=false): string {
  const x = assess(rows,t);
  return `<tr class="${chosen?"chosen":""}"><th scope="row">${esc(label)}${chosen?" · selected":""}</th>
    <td>${x.n}</td><td>${x.flags}</td><td>${x.tp}</td><td>${x.fp}</td><td>${x.fn}</td><td>${x.tn}</td>
    <td>${rate(x.precision)}</td><td>${rate(x.recall)}</td><td>${rate(x.falseRate)}</td></tr>`;
}

function archive(rows: Pair[], cut: number, isWeekly: boolean): string {
  const meta = quoteMeta().series;
  return `<details><summary>Inspect ${rows.length} paired observations</summary>
    <p>${isWeekly ? "Each row is one product and week. The decision date is Friday. The outcome date is the following Monday." : "The decision is at month end. Dates in the outcome column identify the month being measured."}</p>
    <div class="table-wrap scan" tabindex="0"><table><thead><tr><th>Decision</th><th>${isWeekly?"Product":"Signal period"}</th><th>Change</th><th>Outcome period</th><th>Change</th><th>Result</th></tr></thead><tbody>
    ${[...rows].reverse().map(r=>`<tr><th scope="row">${r.decision}</th><td>${isWeekly?esc(meta[r.series].commodity):r.input.slice(0,7)}</td><td>${fmtPct(r.change,2)}</td><td>${r.outcome.slice(0,isWeekly?10:7)}</td><td>${fmtPct(r.result,2)}</td><td>${outcome(r,cut)}</td></tr>`).join("")}
    </tbody></table></div></details>`;
}

export function validationView(route: Route): View {
  const p = route.params;
  const key = p.get("signal") as Signal;
  const signal = Object.hasOwn(signals,key) ? key : "groceries";
  const item = signals[signal];
  const wk = signal === "quotes";
  const cut = item.cuts.includes(Number(p.get("cut"))) ? Number(p.get("cut")) : item.initial;
  const horizon = p.get("lead")==="6" ? 6 : 3;
  const period = !wk && ["before","after","below"].includes(p.get("period")??"") ? p.get("period")! : "all";
  const r = release();
  const trial = monthly(item.id,series(item.id)?.points??[],series(signals.groceries.id)?.points??[],item.lag,horizon,r?.generated_at.slice(0,10)??"");
  const full = wk ? weekly(market().triples) : trial.rows;
  const rows = full.filter(x=>period==="before"?x.decision<"2020":period==="after"?x.decision>="2020":period==="below"?!x.baseline:true);
  const x = assess(rows,cut);
  const counts = [["Hits",x.tp,"hit"],["False alarms",x.fp,"false"],["Misses",x.fn,"miss"],["Quiet",x.tn,"quiet"]] as const;
  const tag = wk ? "Toronto · Fixed historical sample" : "Ontario · Updated with the data release";
  const rule = wk ? "After a weekly increase of at least "+cut+"%, did the same produce package rise another 10% or more the following week?" :
    "When "+item.name+" rose at least "+cut+"% year over year, was Ontario grocery inflation at least 5% "+horizon+" months after the decision?";
  const heading = "Historical validation of warning thresholds";
  const caption = wk ? "product-weeks" : "decision months";
  const decision = wk ? "Check supply and ask for a firm quote before reserving stock." : "Check orders, household budgets and local access before treating a price signal as a supply problem.";
  const byGroup = wk ? Object.entries(quoteMeta().series).map(([k,v])=>scoreRow(v.commodity,rows.filter(x=>x.series===k),cut)).join("") :
    (period==="all"||period==="below" ? scoreRow("Before 2020",rows.filter(x=>x.decision<"2020"),cut)+scoreRow("2020 onwards",rows.filter(x=>x.decision>="2020"),cut) : "");
  const farm = signal==="farm"?farmReview(r,horizon,cut):null;
  const body = !rows.length ? `<div class="notice"><h2>No eligible comparisons</h2><p>${farm?.html?"No pair met all the release-date and sample requirements. The warning score is unavailable. See the separate revised comparison and prospective check below.":"No observations met the date, sample and data requirements. The fixed Toronto sample is available even when the daily data cannot be loaded."}</p><a href="#/validation?signal=quotes">Open the Toronto test →</a></div>` :
    `<div class="result-panel">
      <p class="folio">${esc(tag)} · ${fmtDate(rows[0].decision)} to ${fmtDate(rows[rows.length-1].decision)}</p>
      <h2>${x.flags?`${x.tp} of ${x.flags} warning${x.flags===1?"":"s"} ${x.tp===1?"was":"were"} followed by the specified outcome.`:"The rule issued no warnings."}</h2>
      <p>${x.events?`The rule missed ${x.fn} of ${x.events} event${x.events===1?"":"s"}. `:"There were no events in this sample. "}${decision}</p>
      <dl class="metrics">${figure("Precision",rate(x.precision),x.tp+" hits / "+x.flags+" warnings")}${figure("Sensitivity",rate(x.recall),x.tp+" hits / "+x.events+" events")}${figure("Event frequency",rate(x.rate),x.events+" events / "+x.n+" "+caption)}${figure("False positive rate",rate(x.falseRate),x.fp+" alarms / "+(x.n-x.events)+" non-events")}</dl>
      <div class="split-bar" aria-hidden="true">${counts.map(([,n,c])=>`<i class="${c}" style="width:${100*n/x.n}%"></i>`).join("")}</div>
      <div class="breakdown">${counts.map(([name,n,c])=>`<span><i class="${c}"></i>${name} <b>${n}</b></span>`).join("")}</div>
    </div>
    <h2>What changes if you raise the threshold?</h2>
    <p>Read across each row. A stricter rule can reduce false alarms and still miss more events. ${wk?"The reference rule uses the same 10% rise in both weeks.":"The reference rule simply carries forward the last known grocery inflation reading. It flags a month if that reading was already at least 5%."}</p>
    <div class="table-wrap" tabindex="0"><table class="compare"><caption>${x.n} ${caption} · Same outcome for all rules</caption>
      <thead><tr><th>Rule or subset</th><th>Pairs</th><th>Warnings</th><th>Hits</th><th>False alarms</th><th>Misses</th><th>Quiet</th><th>Precision</th><th>Sensitivity</th><th>False positive rate</th></tr></thead>
      <tbody>${item.cuts.map(t=>scoreRow(t+"%"+(wk&&t===10?" reference":""),rows,t,cut===t)).join("")}${wk?"":scoreRow("Carry forward",rows,null)}</tbody>
      ${byGroup?`<tbody><tr><th colspan="10">Selected rule by ${wk?"product":"decision period"}</th></tr>${byGroup}</tbody>`:""}
    </table></div>
    <p class="meta">A dash means there is no denominator. A quiet period has neither a warning nor an event. Rates use unrounded changes.</p>
    <button class="btn" id="pairs-download">Download paired results · CSV</button>
    ${archive(rows,cut,wk)}`;
  const html = `${researchNav("validation")}
    <p class="eyebrow">Research question 01</p><h1 id="page-title" tabindex="-1">${heading}</h1>
    <p class="lede">Did a signal give useful notice, and how often did it get the call wrong? Choose a signal and compare it with what followed.</p>
    <p><a href="#/forage">Test July river flow against local hay yields →</a></p>
    <div class="controls">${picker("signal","Warning signal",signal,Object.entries(signals).map(([k,v])=>[k,v.name]))}
      ${picker("cut","Warn at or above",cut,item.cuts.map(c=>[c,c+"%"]))}
      ${wk?"":picker("lead","Look ahead",horizon,[[3,"3 months"],[6,"6 months"]])+picker("period","Decision sample",period,[["all","All eligible months"],["before","Before 2020"],["after","2020 onwards"],["below","Prior inflation below 5%"]])}</div>
    <p class="rule">${esc(rule)}</p>
    ${!wk && full.length ? `<p class="meta">Based on ${full.length} eligible decision months across the full period. ${trial.omitted.missing + trial.omitted.unpublished} months excluded for gaps or publication timing. ${trial.omitted.pending} awaiting follow-up.</p>` : ""}
    ${body}
    ${farm?.html??""}
    <h2>What the publication-date test can establish</h2>
    ${wk ? `<p>Toronto wholesale asking prices for three Ontario products. We compare three adjacent Monday to Friday weeks, each with five quoted midpoints. The signal uses the first two weeks. The third week determines the outcome. ${cite([41,42])}</p>
      <p>Quote dates stand in for availability. Publication times and completed sales are unavailable. A missing day excludes the affected window. This fixed December 2026 sample tests price continuation only.</p>
      <a href="#/evidence?panel=screen&t=${cut}">See the original screen and source files →</a>` :
      `<p>The decision falls on the last day of each month. The signal uses the month ${item.lag===1?"immediately before it":"three months earlier"} and the same month a year earlier. The comparison rule uses the previous month’s grocery index. We require both levels for each change to have release dates on or before the decision. The outcome uses the later month’s grocery index and its year-earlier value.</p>
      <p>Across the full overlap, we excluded ${trial.omitted.missing} missing pairs, ${trial.omitted.unpublished} with unavailable or incompatible release dates and ${trial.omitted.pending} awaiting later observations. These counts precede the sample filter.</p>
      <p>This is a retrospective check with current data and reported release dates. Revisions can exclude earlier years. We cannot reconstruct every original release. Repeated high months may belong to one episode. Choose “Prior inflation below 5%” to remove months already above or at the outcome threshold.</p>
      <p class="meta">${stamp("ON-01")} ${signal==="farm"?" · "+stamp("ON-18"):signal==="diesel"?" · "+stamp("ON-02"):""} · ${esc(r?.release_id??"Release unavailable")}</p>`}
    <p class="notice">These are exploratory price thresholds. Overlapping observations are related. There is no independent prospective test here. Price increases alone cannot establish a shortage or validate the delivery deadlines in the five exercises.</p>
    <a class="btn primary" href="#/action${wk?"?trigger="+cut:""}">What did acting early change? →</a>`;
  return {title:heading,nav:"evidence",crumbs:[[heading]],html,mount(root) {
    bindPicks(root,"validation");
    farm?.mount(root);
    root.querySelector("#pairs-download")?.addEventListener("click",()=>download("ontario-warning-"+signal+".csv",
      toCsv(["release","series","sample","decision","signal_period","signal_available","signal_pct","cut_pct","baseline_flag","outcome_period","outcome_pct","target_pct","classification"],
        rows.map(z=>[wk?"2026-12-17":r?.release_id,z.series,period,z.decision,z.input,z.available,z.change,cut,Number(z.baseline),z.outcome,z.result,wk?10:5,outcome(z,cut)]))));
  }};
}
