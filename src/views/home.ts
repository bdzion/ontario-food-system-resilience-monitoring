import { en } from "../lang/en";
import { enLive } from "../lang/en-live";
import { release, series } from "../data/live";
import { fmtDate, fmtPct } from "../lib/format";
import { changeText, periodText } from "../lib/indicators";
import { esc, rich } from "../ui/dom";
import type { View } from "./types";

const H = enLive.home;

function nowPanel(): string {
  const r = release();
  if (!r) return `<aside class="now" aria-labelledby="now-title"><h2 id="now-title">${esc(H.nowTitle)}</h2><p class="meta">${esc(enLive.monitor.unavailable)}</p></aside>`;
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
    <h2 id="now-title">${esc(H.nowTitle)}</h2>
    <dl class="now-list">${items.map(([k, v, note]) => `<div><dt>${esc(k)}</dt><dd><span class="now-v">${esc(v)}</span><span class="meta">${esc(note)}</span></dd></div>`).join("")}</dl>
    <p class="meta">${esc(H.nowNote)}</p>
    <p><a href="#/monitor">${esc(H.nowMore)} →</a></p>
  </aside>`;
}

export function homeView(): View {
  const t = en.home;
  const html = `
  <div class="hero-grid">
    <section class="hero" aria-labelledby="page-title">
      <h1 id="page-title" tabindex="-1">${esc(en.lab.full)}</h1>
      <p class="lede">${esc(t.question)}</p>
      <div class="paths">
        <a class="btn primary big-btn" href="#/case/forage">${esc(t.primary)} <span aria-hidden="true">→</span></a>
        <p class="path-note">${esc(t.primaryNote)}</p>
        <p class="secondary-paths">
          <a href="#/monitor">${esc(enLive.monitor.title)}</a>
          <a href="#/ontario">${esc(t.explore)}</a>
          <a href="#/evidence">${esc(t.evidence)}</a>
        </p>
      </div>
    </section>
    ${nowPanel()}
  </div>

  <section class="think" aria-labelledby="think-title">
    <h2 id="think-title">${esc(t.thinkTitle)}</h2>
    ${t.think.map((p) => `<p>${rich(p)}</p>`).join("")}
    <ol class="ladder">${t.lines
      .map(([name, desc], i) => `<li><span class="ladder-n" aria-hidden="true">${i + 1}</span><strong>${esc(name)}</strong><span>${esc(desc)}</span></li>`)
      .join("")}</ol>
    <p>${esc(t.thinkClose)}</p>
  </section>

  <section aria-labelledby="chain-home">
    <h2 id="chain-home">${esc(H.chainTitle)}</h2>
    <ol class="chain-home">${H.chainCards
      .map(([name, desc, href], i) => {
        const ext = href.startsWith("http");
        return `<li><a href="${esc(href)}"${ext ? ' rel="noopener" target="_blank"' : ""}><span class="chain-head"><span class="chain-n" aria-hidden="true">${i + 1}</span><strong>${esc(name)}</strong></span><span>${esc(desc)}</span>${ext ? '<span class="sr-only"> (opens in a new tab)</span>' : ""}</a></li>`;
      })
      .join("")}</ol>
    <p><a href="#/vision">${esc(H.visionLink)} →</a></p>
  </section>

  <section class="scope" aria-labelledby="scope-title">
    <h2 id="scope-title">${esc(t.scopeTitle)}</h2>
    <ul class="tick-list">${t.scope.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>
  </section>

  <div class="two-col">
    <section aria-labelledby="rq-title">
      <h2 id="rq-title">${esc(t.rqTitle)}</h2>
      <p>${esc(t.rq)}</p>
    </section>
    <section aria-labelledby="alliance-title">
      <h2 id="alliance-title">${esc(t.allianceTitle)}</h2>
      <p>${rich(t.alliance)}</p>
      <p class="meta"><a href="#/partnership">${esc(t.allianceLink)}</a></p>
    </section>
  </div>`;
  return { title: en.lab.full, crumbs: [], html, nav: "home" };
}
