import { en } from "../lang/en";
import { enLive } from "../lang/en-live";
import { release, series } from "../data/live";
import { fmtDate, fmtPct } from "../lib/format";
import { changeText, periodText } from "../lib/indicators";
import { cite, esc, legend } from "../ui/dom";
import { enPages } from "../lang/en-pages";
import type { View } from "./types";

const H = enLive.home;

function nowPanel(): string {
  const r = release();
  if (!r) return `<aside class="now" aria-labelledby="now-title"><h2 id="now-title">${esc(enPages.home.nowTitle)}</h2><p class="meta">${esc(enLive.monitor.unavailable)}</p></aside>`;
  const items: [string, string, string][] = [];
  const g = series("cpi_food_stores_on");
  if (g?.latest) items.push([H.groceries, changeText(g.change_pct).replace(/ from a year earlier$/, ""), `${periodText(g.freq, g.latest.t)}, against a year earlier`]);
  const pb = r.hay?.counties.find((c) => c.county === "Peterborough");
  if (pb?.pct_of_baseline != null) items.push([H.hay, fmtPct(pb.pct_of_baseline, 0), H.hayShare("", pb.year).trim()]);
  const st = r.rivers?.stations ?? [];
  if (st.length) {
    const low = st.filter((s) => s.class === "below" || s.class === "much_below").length;
    items.push([H.rivers, H.riversOf(low, st.length), `last seven days, to ${fmtDate(r.rivers!.latest_period)}`]);
  }
  if (r.alerts) items.push([H.alerts, String(r.alerts.alerts.length), `${H.alertsCount(r.alerts.alerts.length)} on ${fmtDate(r.generated_at.slice(0, 10))}`]);
  return `<aside class="now" aria-labelledby="now-title">
    <h2 id="now-title">${esc(enPages.home.nowTitle)}</h2>
    <dl class="now-list">${items.map(([k, v, note]) => `<div><dt>${esc(k)}</dt><dd><span class="now-v">${esc(v)}</span><span class="meta">${esc(note)}</span></dd></div>`).join("")}</dl>
    <p class="meta">${esc(enPages.home.nowNote)}</p>
    <p><a href="#/indicators">${esc(enPages.home.nowMore)} →</a></p>
  </aside>`;
}

export function homeView(): View {
  const P = enPages.home;
  const html = `
  <section class="hero-band" aria-labelledby="page-title">
    <p class="eyebrow">${esc(P.eyebrow)}</p>
    <div class="hero-grid">
      <div class="hero">
        <h1 id="page-title" tabindex="-1">${esc(P.title)}</h1>
        <p class="lede">${esc(P.lede)}</p>
        <p><a class="btn primary big-btn" href="#/system">${esc(P.start)} <span aria-hidden="true">→</span></a></p>
      </div>
      ${nowPanel()}
    </div>
    <ul class="tiles">${P.tiles
      .map(([v, label, src]) => `<li><span class="tile-v">${esc(v)}</span><span class="tile-l">${esc(label)} ${cite([src])}</span></li>`)
      .join("")}</ul>
  </section>

  <section class="callout why" aria-labelledby="why-title">
    <h2 id="why-title">${esc(P.whyTitle)}</h2>
    ${P.why.map((x) => `<p>${esc(x)}</p>`).join("")}
  </section>

  <section aria-labelledby="steps-title">
    <h2 id="steps-title">${esc(P.stepsTitle)}</h2>
    <p>${esc(P.stepsIntro)}</p>
    <ol class="steps-home">${P.steps
      .map(([name, desc, href], i) => `<li><a href="${href}"><span class="chain-head"><span class="chain-n" aria-hidden="true">${i + 1}</span><strong>${esc(name)}</strong></span><span>${esc(desc)}</span><span class="go" aria-hidden="true">→</span></a></li>`)
      .join("")}</ol>
  </section>

  <div class="two-col">
    <section aria-labelledby="terms-title">
      <h2 id="terms-title">${esc(P.termsTitle)}</h2>
      <dl class="terms-dl">${P.terms.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join("")}</dl>
    </section>
    <section aria-labelledby="labels-title">
      <h2 id="labels-title">${esc(P.labelsTitle)}</h2>
      <p>${esc(P.labelsIntro)}</p>
      ${legend()}
    </section>
  </div>

  <div class="two-col">
    <section aria-labelledby="who-title">
      <h2 id="who-title">${esc(P.whoTitle)}</h2>
      <p>${esc(P.who)} ${cite([13, 14])}</p>
      <p>${esc(P.contact)}: <a href="mailto:${esc(en.foot.email)}">${esc(en.foot.email)}</a></p>
    </section>
    <section aria-labelledby="not-title">
      <h2 id="not-title">${esc(P.notTitle)}</h2>
      <ul>${P.not.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
    </section>
  </div>`;
  return { title: en.lab.full, crumbs: [], html, nav: "home" };
}
