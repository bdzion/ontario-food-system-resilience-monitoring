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
import { pageHead } from "../ui/layout";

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

/** One line per monthly signal: its default rule against the simple grocery rule, 3 months ahead. */
function summary(asOf: string): string {
  const groc = series(signals.groceries.id)?.points ?? [];
  const lines = (["groceries","vegetables","diesel"] as Signal[]).map(k=>{
    const s = signals[k];
    const t = monthly(s.id, series(s.id)?.points ?? [], groc, s.lag, 3, asOf).rows;
    const fresh = t.filter(x=>!x.baseline);
    const a = assess(t,s.initial), base = assess(t,null), f = assess(fresh,s.initial);
    return { k, s, n:t.length, a, base, f, freshN:fresh.length };
  }).filter(x=>x.n);
  if (!lines.length) return "";
  const pct = (v:number|null) => v==null ? "—" : fmtPct(v,0);
  const beats = lines.filter(x=>x.k!=="groceries" && x.a.precision!=null && x.base.precision!=null && x.a.precision>x.base.precision && (x.a.recall??0)>=(x.base.recall??0));
  return `<section class="callout finding" aria-labelledby="finding-title">
    <h2 id="finding-title">What we found so far</h2>
    <p>${beats.length ? "At least one upstream price signal did better than simply watching grocery prices. Check its sample size before relying on it." : "Neither fresh vegetable prices nor diesel prices gave more reliable notice than simply watching grocery prices themselves."} The test below looks three months ahead from the end of each month.</p>
    <div class="table-wrap" tabindex="0"><table class="summary-compare"><caption>Each signal at its default threshold, compared with the simple rule</caption>
      <thead><tr><th scope="col">Signal</th><th scope="col">Months tested</th><th scope="col">How often high grocery inflation followed anyway</th><th scope="col">Warnings that came true</th><th scope="col">High-inflation months it caught</th><th scope="col">Simple rule: warnings that came true / months caught</th><th scope="col">New episodes caught</th></tr></thead>
      <tbody>${lines.map(x=>`<tr><th scope="row"><a href="#/validation?signal=${x.k}">${esc(x.s.name)}</a> · ${x.s.initial}%</th><td>${x.n}</td><td>${pct(x.a.rate)}</td><td>${pct(x.a.precision)}</td><td>${pct(x.a.recall)}</td><td>${pct(x.base.precision)} / ${pct(x.base.recall)}</td><td>${x.f.events ? `${x.f.tp} of ${x.f.events}` : "none in sample"}</td></tr>`).join("")}</tbody>
    </table></div>
    <p class="meta">The simple rule warns when last month's grocery inflation was already 5% or more. "New episodes" are high-inflation months that followed a month below 5%, which the simple rule cannot catch. Farm prices have too few usable release dates for this test; see that signal for a separate comparison.</p>
    <p>For a decision-maker, this matters. Public price figures can confirm that pressure is building, but they gave little extra notice. Earlier notice would have to come from information closer to the farm and the warehouse: stocks, orders and delivery times.</p>
  </section>`;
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
  const counts = [["Came true",x.tp,"hit"],["False alarms",x.fp,"false"],["Missed",x.fn,"miss"],["Quiet",x.tn,"quiet"]] as const;
  const simple = wk ? assess(rows,10) : assess(rows,null);
  const verdict = !x.flags ? "" : wk
    ? `Prices rose another 10% in ${rate(x.rate)} of all weeks. After a warning, they did so ${rate(x.precision)} of the time.`
    : `High grocery inflation followed in ${rate(x.rate)} of all months. After a warning, it followed ${rate(x.precision)} of the time. ${simple.flags ? `The simple rule of watching last month's grocery inflation was right ${rate(simple.precision)} of the time and caught ${rate(simple.recall)} of those months.` : "The simple rule issues no warnings in this sample, because every month here started below 5%."}`;
  const tag = wk ? "Toronto · Fixed historical sample" : "Ontario · Updated with the data release";
  const rule = wk ? "After a weekly increase of at least "+cut+"%, did the same produce package rise another 10% or more the following week?" :
    "When "+item.name+" rose at least "+cut+"% year over year, was Ontario grocery inflation at least 5% "+horizon+" months after the decision?";
  const heading = "Did past warnings come true?";
  const caption = wk ? "product-weeks" : "decision months";
  const decision = wk ? "Check supply and ask for a firm quote before reserving stock." : "Check orders, household budgets and local access before treating a price signal as a supply problem.";
  const byGroup = wk ? Object.entries(quoteMeta().series).map(([k,v])=>scoreRow(v.commodity,rows.filter(x=>x.series===k),cut)).join("") :
    (period==="all"||period==="below" ? scoreRow("Before 2020",rows.filter(x=>x.decision<"2020"),cut)+scoreRow("2020 onwards",rows.filter(x=>x.decision>="2020"),cut) : "");
  const farm = signal==="farm"?farmReview(r,horizon,cut):null;
  const body = !rows.length ? `<div class="notice"><h2>${farm?.html?"Why farm prices have no score":"No months to test"}</h2><p>${farm?.html?"Statistics Canada often republishes several years of farm prices on one date. We therefore cannot tell what a buyer would have known at the end of each month, so a fair test is not possible. Below we show two other things: the pattern in the revised figures, and a record that starts now and will allow a fair test in future.":"No months met the date and data requirements. The Toronto test uses a fixed sample and works even when the daily data cannot be loaded."}</p><a href="#/validation?signal=quotes">Open the Toronto test →</a></div>` :
    `<div class="result-panel">
      <p class="folio">${esc(tag)} · ${fmtDate(rows[0].decision)} to ${fmtDate(rows[rows.length-1].decision)}</p>
      <h2>${x.flags?`${x.tp} of ${x.flags} warning${x.flags===1?"":"s"} came true.`:"The rule issued no warnings."}</h2>
      <div class="wide-two verdict"><p>${x.events?`It missed ${x.fn} of the ${x.events} ${wk?"weeks with a further rise":"months with high grocery inflation"}. `:"Nothing it was looking for happened in this sample. "}${esc(verdict)}</p>
      <p class="decide"><strong>What to do with a warning.</strong> ${decision}</p></div>
      <dl class="metrics">${figure("Warnings that came true",rate(x.precision),"precision · "+x.tp+" of "+x.flags+" warnings")}${figure("Events caught",rate(x.recall),"sensitivity · "+x.tp+" of "+x.events+" events")}${figure("How often it happens anyway",rate(x.rate),x.events+" of "+x.n+" "+caption)}${figure("False alarm rate",rate(x.falseRate),x.fp+" of "+(x.n-x.events)+" quiet "+(wk?"weeks":"months"))}</dl>
      <div class="split-bar" aria-hidden="true">${counts.map(([,n,c])=>`<i class="${c}" style="width:${100*n/x.n}%"></i>`).join("")}</div>
      <div class="breakdown">${counts.map(([name,n,c])=>`<span><i class="${c}"></i>${name} <b>${n}</b></span>`).join("")}</div>
    </div>
    <div class="wide-two head-pair"><h2>What changes if you raise the threshold?</h2>
    <p>Read across each row. A stricter rule raises fewer false alarms but misses more events. ${wk?"The reference rule warns after a 10% rise, the same size as the rise it is looking for.":"The last row is the simple rule: warn if last month's grocery inflation was already 5% or more. A signal is worth watching only if it does better than this."}</p></div>
    <div class="table-wrap" tabindex="0"><table class="compare"><caption>${x.n} ${caption} · Same outcome for all rules</caption>
      <thead><tr><th>Rule or subset</th><th>${wk?"Weeks":"Months"}</th><th>Warnings</th><th>Came true</th><th>False alarms</th><th>Missed</th><th>Quiet</th><th>Warnings that came true</th><th>Events caught</th><th>False alarm rate</th></tr></thead>
      <tbody>${item.cuts.map(t=>scoreRow(t+"%"+(wk&&t===10?" reference":""),rows,t,cut===t)).join("")}${wk?"":scoreRow("Simple rule (carry forward)",rows,null)}</tbody>
      ${byGroup?`<tbody><tr><th colspan="10">Selected rule by ${wk?"product":"decision period"}</th></tr>${byGroup}</tbody>`:""}
    </table></div>
    <div class="table-foot"><p class="meta">A dash means there was nothing to divide by. A quiet ${wk?"week":"month"} had no warning and no event. Rates use unrounded changes.</p>
    <button class="btn" id="pairs-download">Download paired results · CSV</button></div>
    ${archive(rows,cut,wk)}`;
  const html = `${researchNav("validation")}
    ${pageHead({ eyebrow: "Evidence 1 of 2 · Historical test of warning thresholds", title: heading,
      lede: "A warning is only useful if it comes before the problem and is right often enough to act on. Here we go back over the public record and check how often a price warning was followed by high grocery inflation, and how often it was a false alarm.",
      aside: `<h2 class="small-h">Four numbers to read</h2><dl class="defs"><div><dt>Warnings that came true</dt><dd>Of all the warnings, the share followed by the event.</dd></div><div><dt>Events caught</dt><dd>Of all the events, the share that had a warning first.</dd></div><div><dt>How often it happens anyway</dt><dd>The share of all months with the event. A useful warning beats this.</dd></div><div><dt>Simple rule</dt><dd>Warn when grocery inflation is already 5% or more. The test to beat.</dd></div></dl>` })}
    ${summary(r?.generated_at.slice(0,10)??"")}
    <div class="section-top tool-top">
      <div><h2>Test a signal yourself</h2><p>Choose a signal, the size of rise that triggers a warning, and how far ahead to look.</p></div>
      <a class="btn" href="#/forage">Test river flow and hay instead →</a>
    </div>
    <div class="controls">${picker("signal","Warning signal",signal,Object.entries(signals).map(([k,v])=>[k,v.name]))}
      ${picker("cut","Warn at or above",cut,item.cuts.map(c=>[c,c+"%"]))}
      ${wk?"":picker("lead","Look ahead",horizon,[[3,"3 months"],[6,"6 months"]])+picker("period","Months to include",period,[["all","All months"],["before","Before 2020"],["after","2020 onwards"],["below","New episodes only (last month below 5%)"]])}</div>
    <p class="rule">${esc(rule)}</p>
    ${!wk && full.length ? `<ul class="stat-chips" aria-label="Months in this test">
      <li><b>${full.length}</b><span>months could be tested</span></li>
      <li><b>${trial.omitted.missing + trial.omitted.unpublished}</b><span>left out: a figure was missing or not yet published at month end</span></li>
      <li><b>${trial.omitted.pending}</b><span>too recent to know the outcome</span></li>
    </ul>` : ""}
    ${body}
    ${farm?.html??""}
    <section class="method" aria-labelledby="method-title">
      <h2 id="method-title">How the test works, and its limits</h2>
      <div class="method-grid">${wk ? `
        <article><h3>What is compared</h3><p>Toronto wholesale asking prices for three Ontario products. We take three back-to-back Monday-to-Friday weeks, each with five daily prices. The first two weeks give the signal; the third gives the outcome. ${cite([41,42])}</p></article>
        <article><h3>What is assumed</h3><p>The date of each price stands in for when it was known. Publication times and actual sales are not available. A missing day drops that three-week window.</p></article>
        <article><h3>What it cannot show</h3><p>This fixed December 2026 sample tests whether a price rise continued. It says nothing about supply or shortages. <a href="#/evidence?panel=screen&t=${cut}">See the original screen and source files →</a></p></article>` : `
        <article><h3>When the decision is made</h3><p>On the last day of each month. The signal compares the month ${item.lag===1?"just before":"three months before"} with the same month a year earlier. Both figures must have been published by that day. The outcome is grocery inflation ${horizon} months later.</p></article>
        <article><h3>What was left out</h3><p>${trial.omitted.missing} months had a missing figure and ${trial.omitted.unpublished} had a figure not yet published, or with no recorded release date, at month end. ${trial.omitted.pending} are too recent to score. These counts are before any choice of months.</p></article>
        <article><h3>What a look-back cannot show</h3><p>We use today's figures and their recorded release dates. Statistics Canada sometimes revises figures, so we cannot rebuild every figure as first published. Several high months in a row may be one episode. Choose “New episodes only” to drop months already at 5% or more.</p></article>`}
      </div>
      <div class="method-foot">
        <p class="notice">These thresholds are for exploration. They were not set in advance, and the months overlap. A fair test needs rules fixed before the season, which the record under the farm prices has started. A price rise on its own does not show a shortage, and it says nothing about the delivery times in the five examples.</p>
        <div class="method-next">
          ${wk ? "" : `<p class="meta">${stamp("ON-01")} ${signal==="farm"?" · "+stamp("ON-18"):signal==="diesel"?" · "+stamp("ON-02"):""} · ${esc(r?.release_id??"Release unavailable")}</p>`}
          <a class="btn primary" href="#/action${wk?"?trigger="+cut:""}">Evidence 2: Does acting early help? →</a>
        </div>
      </div>
    </section>`;
  return {title:heading,nav:"evidence",crumbs:[[heading]],html,mount(root) {
    bindPicks(root,"validation");
    farm?.mount(root);
    root.querySelector("#pairs-download")?.addEventListener("click",()=>download("ontario-warning-"+signal+".csv",
      toCsv(["release","series","sample","decision","signal_period","signal_available","signal_pct","cut_pct","baseline_flag","outcome_period","outcome_pct","target_pct","classification"],
        rows.map(z=>[wk?"2026-12-17":r?.release_id,z.series,period,z.decision,z.input,z.available,z.change,cut,Number(z.baseline),z.outcome,z.result,wk?10:5,outcome(z,cut)]))));
  }};
}
