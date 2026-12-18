import { atlas, bindAtlas, mapQuestion, mapState } from "../ui/atlas";
import { bindBrief, brief } from "../ui/brief";
import { buildHash } from "../ui/router";
import { bindChart, spotlight, topics } from "../ui/trend";
import type { Route } from "../ui/router";
import { en } from "../lang/en";
import { enLive } from "../lang/en-live";
import { release, series, sourceStatus } from "../data/live";
import { fmtDate, fmtPct } from "../lib/format";
import { changeText, periodText } from "../lib/indicators";
import { cite, esc, legend } from "../ui/dom";
import { enPages } from "../lang/en-pages";
import type { View } from "./types";

const H = enLive.home;

function nowPanel(place:string): string {
  const r = release();
  if (!r) return "";
  const items: [string, string, string][] = [];
  const note = (id:string) => {
    const src = sourceStatus(id);
    if (src?.status === "stale") return "Last good reading · ";
    if (src?.late) return "Past expected update · ";
    if (src?.note) return "Partial coverage · ";
    return "";
  };
  const g = series("cpi_food_stores_on");
  if (g?.latest) items.push([H.groceries, changeText(g.change_pct).replace(/ from a year earlier$/, ""), note(g.source)+`${periodText(g.freq, g.latest.t)}, year over year`]);
  const pb = r.hay?.counties.find((c) => c.county === place);
  if (pb?.pct_of_baseline != null) items.push([place+" hay yield", fmtPct(pb.pct_of_baseline, 1), note("ON-16")+`of the prior mean (${pb.baseline_years} years), ${pb.year}`]);
  const st = r.rivers?.stations ?? [];
  if (st.length) {
    const valid = st.filter(s=>s.class!=="unknown" && !s.retained);
    const low = valid.filter((s) => s.class === "below" || s.class === "much_below").length;
    if (valid.length) items.push([H.rivers, H.riversOf(low, valid.length), note("ON-12")+`seven-day means to ${fmtDate(r.rivers!.latest_period)}`]);
  }
  if (r.alerts) items.push(["Weather alert types at update", String(r.alerts.alerts.length), note("ON-13")+`recorded ${fmtDate(r.alerts.retrieved.slice(0,10))} UTC`]);
  return `<aside class="now" aria-labelledby="now-title">
    <h2 id="now-title">Ontario readings · ${fmtDate(r.generated_at.slice(0,10))} UTC</h2>
    <dl class="now-list">${items.map(([k, v, note]) => `<div><dt>${esc(k)}</dt><dd><span class="now-v">${esc(v)}</span><span class="meta">${esc(note)}</span></dd></div>`).join("")}</dl>
    <p class="meta">${r.sources_ok} of ${r.sources_total} sources reported. <a href="#/evidence?panel=sources">Check dates and gaps</a></p>
    <p class="now-more"><a href="#/indicators">Explore all indicators →</a></p>
  </aside>`;
}

export function homeView(route: Route): View {
  const P = enPages.home;
  const available = topics.filter(([id])=>series(id)?.latest);
  const current = available.find(([id])=>id===route.params.get("topic"));
  const map = mapState(route);
  const indicator = current && enLive.indicators[current[0]];
  const riverExample = release()?.rivers?.stations.find(s=>s.station===map.active.id)?.exercise;
  const target = current?.[2] ?? (map.layer==="flow" ? riverExample ?? "forage" : en.regions.caseFor[map.active.id]);
  const links = [["","Ontario map"],...available].map(([id,name])=>{
    const q = new URLSearchParams(route.params);
    q.delete("example");
    if (id) q.set("topic",id);
    else q.delete("topic");
    return `<a href="${esc(buildHash([],q))}" ${(current?.[0]??"")===id?'aria-current="true"':""}>${esc(name)}</a>`;
  });
  const html = `
  <nav class="switcher focus-strip" aria-label="Explore a reading"><span>Explore</span>${links.join("")}</nav>
  <section class="spread" aria-labelledby="page-title">
    <div class="opening">
      <p class="eyebrow">${esc(P.eyebrow)}</p>
      <h1 id="page-title" tabindex="-1">${esc(P.title)}</h1>
      <p class="intro">${esc(P.lede)}</p>
    </div>
    ${current ? spotlight(current[0]) : atlas(route,map)}
    <div class="opening-choices">
      ${indicator ? `<div class="map-question"><strong>What to check next</strong><p>${esc(indicator.next)}</p><span class="meta">This reading cannot tell us ${esc(indicator.cannot.charAt(0).toLowerCase()+indicator.cannot.slice(1))}</span></div>` : mapQuestion(route,map)}
      <div class="start-links"><a class="btn primary" href="#/system">${esc(P.start)} →</a><a href="#brief-title" data-jump="brief-title">Test a decision ↓</a></div>
    </div>
  </section>
  ${brief(route,target)}
  <section class="band why" aria-labelledby="why-title">
    <div class="band-head"><p class="eyebrow">Ontario decision support</p><h2 id="why-title">${esc(P.whyTitle)}</h2><p>${esc(P.why[0])}</p></div>
    <div class="band-body">${P.why.slice(1).map((x) => `<p>${esc(x)}</p>`).join("")}<p><a href="#/about">What the Lab could do with partners →</a></p></div>
  </section>
  ${nowPanel(current || map.layer==="flow" ? "Ontario" : map.active.id)}
  <section class="research-paths" aria-label="Test the evidence">
    <a href="#/validation"><span>Evidence 1 · Past warnings</span><strong>Did past warnings come true? →</strong>Check how often an earlier price or river reading preceded trouble, how often it raised a false alarm and what the rule missed.</a>
    <a href="#/action"><span>Evidence 2 · Early action</span><strong>Does acting early help? →</strong>What studies from Ontario and abroad show about the benefit of acting sooner, and what is still unknown.</a>
  </section>
  <section class="glance-row" aria-labelledby="econ-title">
    <h2 id="econ-title" class="small-h">Ontario's agri-food at a glance</h2>
    <ul class="figures">${P.tiles
      .map(([v, label, src]) => `<li><span class="fig-v">${esc(v)}</span><span class="fig-l">${esc(label)} ${cite([src])}</span></li>`)
      .join("")}</ul>
  </section>


  <section aria-labelledby="steps-title">
    <div class="section-top"><h2 id="steps-title">${esc(P.stepsTitle)}</h2><p>${esc(P.stepsIntro)}</p></div>
    <ol class="steps-home">${P.steps
      .map(([name, desc, href], i) => `<li><a href="${href}"><span class="chain-head"><span class="chain-n" aria-hidden="true">${i + 1}</span><strong>${esc(name)}</strong></span><span>${esc(desc)}</span><span class="go" aria-hidden="true">→</span></a></li>`)
      .join("")}</ol>
  </section>

  <details class="home-guide"><summary>Key terms, evidence labels and who is behind the Lab</summary><div class="home-foot">
    <section aria-labelledby="terms-title">
      <h2 id="terms-title">${esc(P.termsTitle)}</h2>
      <dl class="terms-dl">${P.terms.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join("")}</dl>
    </section>
    <section aria-labelledby="labels-title">
      <h2 id="labels-title">${esc(P.labelsTitle)}</h2>
      <p>${esc(P.labelsIntro)}</p>
      ${legend()}
    </section>
    <section aria-labelledby="who-title">
      <h2 id="who-title">${esc(P.whoTitle)}</h2>
      <p>${esc(P.who)}</p>
      <h3 id="not-title">${esc(P.notTitle)}</h3>
      <ul>${P.not.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
      <p>${esc(P.contact)}: <a href="mailto:${esc(en.foot.email)}">${esc(en.foot.email)}</a></p>
    </section>
  </div></details>`;
  return { title: en.lab.full, crumbs: [], html, nav: "home", mount(root) { bindAtlas(root); bindChart(root); bindBrief(root); } };
}
